package exercise

import (
	"io"
	"net/http"
	"sync"
	"time"
)

type Link struct {
	BookingID int
	ExpiresAt time.Time
}

// Store giả lập database. Không được đổi.
type Store struct {
	mu       sync.Mutex
	links    map[string]Link
	status   map[int]string
	Writes   int
	Notified []int
}

func NewStore() *Store {
	return &Store{links: map[string]Link{}, status: map[int]string{}}
}

func (s *Store) Add(token string, l Link, status string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.links[token] = l
	s.status[l.BookingID] = status
}

func (s *Store) Lookup(token string) (Link, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	l, ok := s.links[token]
	return l, ok
}

// Status đọc chậm như một truy vấn thật.
func (s *Store) Status(id int) string {
	s.mu.Lock()
	v := s.status[id]
	s.mu.Unlock()
	time.Sleep(time.Millisecond)
	return v
}

// SetStatus ghi đè, không kiểm tra gì.
func (s *Store) SetStatus(id int, v string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.status[id] = v
	s.Writes++
}

// ConfirmIfPending giống UPDATE ... SET status='confirmed' WHERE status='pending'.
// Trả true nếu lần gọi này đã đổi trạng thái.
func (s *Store) ConfirmIfPending(id int) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.status[id] != "pending" {
		return false
	}
	s.status[id] = "confirmed"
	s.Writes++
	return true
}

func (s *Store) Notify(id int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.Notified = append(s.Notified, id)
}

// NewHandler phục vụ /confirm/{token}.
func NewHandler(store *Store, now func() time.Time) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /confirm/{token}", func(w http.ResponseWriter, r *http.Request) {
		if _, ok := store.Lookup(r.PathValue("token")); !ok {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		io.WriteString(w, `<form method="post"><button>Xác nhận đơn</button></form>`)
	})
	mux.HandleFunc("POST /confirm/{token}", func(w http.ResponseWriter, r *http.Request) {
		l, ok := store.Lookup(r.PathValue("token"))
		if !ok {
			http.NotFound(w, r)
			return
		}
		if now().After(l.ExpiresAt) {
			http.Error(w, "Link đã hết hạn", http.StatusGone)
			return
		}
		if store.ConfirmIfPending(l.BookingID) {
			store.Notify(l.BookingID)
		} else if store.Status(l.BookingID) != "confirmed" {
			http.Error(w, "Đơn đã hủy", http.StatusConflict)
			return
		}
		io.WriteString(w, "Đã xác nhận")
	})
	return mux
}
