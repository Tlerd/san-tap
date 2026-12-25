package exercise

import (
	"fmt"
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
	// TODO
	return mux
}
