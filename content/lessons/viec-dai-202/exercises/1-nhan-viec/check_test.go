package exercise

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
)

func call(h http.Handler, method, path, key, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	if key != "" {
		r.Header.Set("Idempotency-Key", key)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestImportsAPI(t *testing.T) {
	t.Run("tạo việc trả 202 kèm chỗ hỏi", func(t *testing.T) {
		jobs := NewJobs()
		h := NewAPI(jobs)
		w := call(h, "POST", "/imports", "k1", `{"fileId":"f1"}`)
		loc := w.Header().Get("Location")
		if w.Code != 202 || !strings.HasPrefix(loc, "/imports/imp_") || w.Header().Get("Retry-After") != "10" {
			t.Fatalf("Muốn 202, Location /imports/{id}, Retry-After 10. Nhận %d, %q, %q", w.Code, loc, w.Header().Get("Retry-After"))
		}
		g := call(h, "GET", loc, "", "")
		var job Job
		json.Unmarshal(g.Body.Bytes(), &job)
		if g.Code != 200 || job.Status != "queued" {
			t.Errorf("Hỏi %s: muốn 200 và queued, nhận %d %q", loc, g.Code, job.Status)
		}
		if c := call(h, "GET", "/imports/nope", "", "").Code; c != 404 {
			t.Errorf("Id lạ: muốn 404, nhận %d", c)
		}
	})
	t.Run("gửi lại không tạo job thứ hai", func(t *testing.T) {
		jobs := NewJobs()
		h := NewAPI(jobs)
		a := call(h, "POST", "/imports", "k1", `{"fileId":"f1"}`)
		b := call(h, "POST", "/imports", "k1", `{"fileId":"f1"}`)
		if b.Code != 202 || a.Header().Get("Location") != b.Header().Get("Location") || jobs.Created != 1 {
			t.Errorf("Cùng khóa cùng body: muốn cùng Location và 1 job, nhận %d job", jobs.Created)
		}
		if c := call(h, "POST", "/imports", "k1", `{"fileId":"f2"}`).Code; c != 422 {
			t.Errorf("Cùng khóa, body khác: muốn 422, nhận %d", c)
		}
		if c := call(h, "POST", "/imports", "", `{}`).Code; c != 400 || jobs.Created != 1 {
			t.Errorf("Thiếu khóa: muốn 400 và không tạo job, nhận %d, %d job", c, jobs.Created)
		}
	})
	t.Run("hai mươi request cùng khóa cùng lúc", func(t *testing.T) {
		jobs := NewJobs()
		h := NewAPI(jobs)
		var wg sync.WaitGroup
		start := make(chan struct{})
		for range 20 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				<-start
				call(h, "POST", "/imports", "k9", `{}`)
			}()
		}
		close(start)
		wg.Wait()
		if jobs.Created != 1 {
			t.Errorf("Muốn đúng 1 job, nhận %d. Tra khóa và tạo job phải là một bước không chen được.", jobs.Created)
		}
	})
	t.Run("hủy theo từng trạng thái", func(t *testing.T) {
		jobs := NewJobs()
		h := NewAPI(jobs)
		for _, c := range []struct {
			from, to string
			code     int
		}{
			{"queued", "cancelled", 200},
			{"running", "cancel_requested", 202},
			{"succeeded", "succeeded", 409},
			{"failed", "failed", 409},
			{"cancelled", "cancelled", 409},
		} {
			id := jobs.Create()
			jobs.Set(id, c.from)
			code := call(h, "POST", "/imports/"+id+"/cancellation", "", "").Code
			job, _ := jobs.Get(id)
			if code != c.code || job.Status != c.to {
				t.Errorf("Hủy job %s: muốn %d và %s, nhận %d và %s", c.from, c.code, c.to, code, job.Status)
			}
		}
		if code := call(h, "POST", "/imports/nope/cancellation", "", "").Code; code != 404 {
			t.Errorf("Hủy id lạ: muốn 404, nhận %d", code)
		}
	})
}
