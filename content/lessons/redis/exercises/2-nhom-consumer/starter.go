package exercise

import "time"

type Entry struct {
	ID   int
	Data string
}

type Pending struct {
	ID         int
	Consumer   string
	Deliveries int
}

type Stream struct {
	now     func() time.Time
	entries []Entry
	next    int
}

func NewStream(now func() time.Time) *Stream {
	return &Stream{now: now}
}

func (s *Stream) Add(data string) int {
	s.entries = append(s.entries, Entry{ID: len(s.entries) + 1, Data: data})
	return len(s.entries)
}

// Read đang phát rồi quên: consumer chết là tin mất.
func (s *Stream) Read(consumer string, n int) []Entry {
	end := min(s.next+n, len(s.entries))
	out := s.entries[s.next:end]
	s.next = end
	return out
}

func (s *Stream) Ack(id int) bool {
	return false
}

func (s *Stream) Claim(consumer string, minIdle time.Duration, n int) []Entry {
	return nil
}

func (s *Stream) Pending() []Pending {
	return nil
}
