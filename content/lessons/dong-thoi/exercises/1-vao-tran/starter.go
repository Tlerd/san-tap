package exercise

import (
	"errors"
	"slices"
)

var (
	ErrFull   = errors.New("trận đã đủ người")
	ErrJoined = errors.New("bạn đã ở trong trận")
)

type Roster interface {
	Players() []int
	Add(id int)
}

type Match struct {
	capacity int
	roster   Roster
	notify   func(id int)
}

func NewMatch(capacity int, roster Roster, notify func(id int)) *Match {
	return &Match{capacity: capacity, roster: roster, notify: notify}
}

func (m *Match) Join(id int) error {
	players := m.roster.Players()
	if slices.Contains(players, id) {
		return ErrJoined
	}
	if len(players) >= m.capacity {
		return ErrFull
	}
	m.roster.Add(id)
	m.notify(id)
	return nil
}
