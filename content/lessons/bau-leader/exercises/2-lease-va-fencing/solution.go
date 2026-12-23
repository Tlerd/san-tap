package exercise

import (
	"errors"
	"time"
)

var (
	ErrStale   = errors.New("term cũ, bị từ chối")
	ErrNoLease = errors.New("không còn lease")
)

type Granter interface {
	Grant(id string, term uint64) bool
}

type Voter struct {
	now    func() time.Time
	ttl    time.Duration
	margin time.Duration
	term   uint64
	holder string
	until  time.Time
}

func NewVoter(now func() time.Time, ttl, margin time.Duration) *Voter {
	return &Voter{now: now, ttl: ttl, margin: margin}
}

func (v *Voter) Grant(id string, term uint64) bool {
	now := v.now()
	if term < v.term {
		return false
	}
	if v.holder != id && v.holder != "" && (term == v.term || now.Before(v.until.Add(v.margin))) {
		return false
	}
	v.term, v.holder, v.until = term, id, now.Add(v.ttl)
	return true
}

type Store struct {
	highest uint64
	Log     []string
}

func (s *Store) Fence(term uint64) { s.highest = max(s.highest, term) }

func (s *Store) Write(term uint64, data string) error {
	if term < s.highest {
		return ErrStale
	}
	s.highest = term
	s.Log = append(s.Log, data)
	return nil
}

type Leader struct {
	id    string
	now   func() time.Time
	ttl   time.Duration
	term  uint64
	until time.Time
}

func NewLeader(id string, now func() time.Time, ttl time.Duration) *Leader {
	return &Leader{id: id, now: now, ttl: ttl}
}

func (l *Leader) Acquire(term uint64, voters []Granter, store *Store) bool {
	start := l.now()
	grants := 0
	for _, v := range voters {
		if v.Grant(l.id, term) {
			grants++
		}
	}
	if grants*2 <= len(voters) {
		return false
	}
	l.term, l.until = term, start.Add(l.ttl)
	store.Fence(term)
	return true
}

func (l *Leader) Write(store *Store, data string) error {
	if !l.now().Before(l.until) {
		return ErrNoLease
	}
	return store.Write(l.term, data)
}
