package exercise

import (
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
	// TODO
	return mux
}
