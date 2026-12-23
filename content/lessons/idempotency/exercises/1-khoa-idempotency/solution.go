package exercise

import (
	"errors"
	"strconv"
	"sync"
	"time"
)

var ErrDeclined = errors.New("thẻ bị từ chối")

type Request struct {
	BookingID int
	Amount    int
}

type Reply struct {
	Status int
	Body   string
}

type record struct {
	req    Request
	done   bool
	reply  Reply
	doneAt time.Time
}

type Service struct {
	charge func(key string, amount int) error
	now    func() time.Time
	ttl    time.Duration
	mu     sync.Mutex
	keys   map[string]*record
}

func NewService(charge func(string, int) error, now func() time.Time, ttl time.Duration) *Service {
	return &Service{charge: charge, now: now, ttl: ttl, keys: map[string]*record{}}
}

// reserve giữ chỗ khóa. rec khác nil nghĩa là người gọi phải trừ tiền.
func (s *Service) reserve(id string, req Request) (rec *record, reply Reply) {
	s.mu.Lock()
	defer s.mu.Unlock()
	old, ok := s.keys[id]
	if ok && old.done && !s.now().Before(old.doneAt.Add(s.ttl)) {
		ok = false
	}
	switch {
	case !ok:
		rec = &record{req: req}
		s.keys[id] = rec
		return rec, Reply{}
	case old.req != req:
		return nil, Reply{422, "key reused"}
	case !old.done:
		return nil, Reply{409, "in progress"}
	}
	return nil, old.reply
}

func (s *Service) Pay(customer int, key string, req Request) Reply {
	if key == "" {
		return Reply{400, "missing key"}
	}
	rec, reply := s.reserve(strconv.Itoa(customer)+"/"+key, req)
	if rec == nil {
		return reply
	}
	err := s.charge(key, req.Amount)
	switch {
	case err == nil:
		reply = Reply{201, "paid"}
	case errors.Is(err, ErrDeclined):
		reply = Reply{402, "declined"}
	default:
		return Reply{202, "pending"}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	rec.done, rec.reply, rec.doneAt = true, reply, s.now()
	return reply
}
