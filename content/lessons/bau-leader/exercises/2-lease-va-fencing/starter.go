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
	return true
}

type Store struct {
	highest uint64
	Log     []string
}

func (s *Store) Fence(term uint64) {}

func (s *Store) Write(term uint64, data string) error {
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
	l.term = term
	return true
}

func (l *Leader) Write(store *Store, data string) error {
	return store.Write(l.term, data)
}
