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

type delivery struct {
	Pending
	at time.Time
}

type Stream struct {
	now     func() time.Time
	entries []Entry
	next    int
	pending map[int]delivery
}

func NewStream(now func() time.Time) *Stream {
	return &Stream{now: now, pending: map[int]delivery{}}
}

func (s *Stream) Add(data string) int {
	s.entries = append(s.entries, Entry{ID: len(s.entries) + 1, Data: data})
	return len(s.entries)
}

func (s *Stream) Read(consumer string, n int) []Entry {
	end := min(s.next+n, len(s.entries))
	out := s.entries[s.next:end]
	for _, e := range out {
		s.pending[e.ID] = delivery{Pending{e.ID, consumer, 1}, s.now()}
	}
	s.next = end
	return out
}

func (s *Stream) Ack(id int) bool {
	_, ok := s.pending[id]
	delete(s.pending, id)
	return ok
}

func (s *Stream) Claim(consumer string, minIdle time.Duration, n int) []Entry {
	var out []Entry
	for id := 1; id <= s.next && len(out) < n; id++ {
		d, ok := s.pending[id]
		if !ok || s.now().Sub(d.at) < minIdle {
			continue
		}
		d.Consumer = consumer
		d.Deliveries++
		d.at = s.now()
		s.pending[id] = d
		out = append(out, s.entries[id-1])
	}
	return out
}

func (s *Stream) Pending() []Pending {
	var out []Pending
	for id := 1; id <= s.next; id++ {
		if d, ok := s.pending[id]; ok {
			out = append(out, d.Pending)
		}
	}
	return out
}
