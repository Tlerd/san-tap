package exercise

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"sync"
	"time"
)

type Job struct {
	ID     string `json:"id"`
	Status string `json:"status"`
}

// Jobs giả lập bảng job. Không được đổi.
type Jobs struct {
	mu      sync.Mutex
	rows    map[string]string
	Created int
}

func NewJobs() *Jobs { return &Jobs{rows: map[string]string{}} }

// Create thêm job "queued" và trả id. Nó chậm như một INSERT thật.
func (j *Jobs) Create() string {
	time.Sleep(time.Millisecond)
	j.mu.Lock()
	defer j.mu.Unlock()
	j.Created++
	id := fmt.Sprintf("imp_%d", j.Created)
	j.rows[id] = "queued"
	return id
}

func (j *Jobs) Get(id string) (Job, bool) {
	j.mu.Lock()
	defer j.mu.Unlock()
	s, ok := j.rows[id]
	return Job{ID: id, Status: s}, ok
}

// Set đặt trạng thái, dùng cho worker.
func (j *Jobs) Set(id, status string) {
	j.mu.Lock()
	defer j.mu.Unlock()
	j.rows[id] = status
}

// Transition đổi trạng thái chỉ khi trạng thái hiện tại là from.
func (j *Jobs) Transition(id, from, to string) bool {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.rows[id] != from {
		return false
	}
	j.rows[id] = to
	return true
}

// NewAPI phục vụ /imports.
func NewAPI(jobs *Jobs) http.Handler {
	mux := http.NewServeMux()
	var mu sync.Mutex
	type saved struct{ body, id string }
	keys := map[string]saved{}

	mux.HandleFunc("POST /imports", func(w http.ResponseWriter, r *http.Request) {
		key := r.Header.Get("Idempotency-Key")
		body, err := io.ReadAll(io.LimitReader(r.Body, 1<<16))
		if key == "" || err != nil {
			http.Error(w, "Thiếu Idempotency-Key", http.StatusBadRequest)
			return
		}
		mu.Lock()
		defer mu.Unlock()
		old, ok := keys[key]
		if !ok {
			old = saved{string(body), jobs.Create()}
			keys[key] = old
		} else if old.body != string(body) {
			http.Error(w, "Khóa đã dùng cho nội dung khác", http.StatusUnprocessableEntity)
			return
		}
		w.Header().Set("Location", "/imports/"+old.id)
		w.Header().Set("Retry-After", "10")
		w.WriteHeader(http.StatusAccepted)
	})
	mux.HandleFunc("GET /imports/{id}", func(w http.ResponseWriter, r *http.Request) {
		job, ok := jobs.Get(r.PathValue("id"))
		if !ok {
			http.NotFound(w, r)
			return
		}
		json.NewEncoder(w).Encode(job)
	})
	mux.HandleFunc("POST /imports/{id}/cancellation", func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		switch {
		case jobs.Transition(id, "queued", "cancelled"):
			w.WriteHeader(http.StatusOK)
		case jobs.Transition(id, "running", "cancel_requested"):
			w.WriteHeader(http.StatusAccepted)
		default:
			if _, ok := jobs.Get(id); !ok {
				http.NotFound(w, r)
				return
			}
			http.Error(w, "Job đã kết thúc", http.StatusConflict)
		}
	})
	return mux
}
