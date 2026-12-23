package exercise

import (
	"errors"
	"sync"
)

var ErrTaken = errors.New("khung giờ này vừa có người đặt")

// Start và End là số phút tính từ 00:00. 19:00 là 1140.
type Booking struct {
	CourtID    int
	Start, End int
	Customer   string
}

type Repo interface {
	HasOverlap(courtID, start, end int) bool
	Insert(b Booking)
}

type Service struct {
	repo   Repo
	mu     sync.Mutex // giữ map courts
	courts map[int]*sync.Mutex
}

func NewService(repo Repo) *Service {
	return &Service{repo: repo, courts: map[int]*sync.Mutex{}}
}

func (s *Service) lockFor(courtID int) *sync.Mutex {
	s.mu.Lock()
	defer s.mu.Unlock()
	m, ok := s.courts[courtID]
	if !ok {
		m = &sync.Mutex{}
		s.courts[courtID] = m
	}
	return m
}

func (s *Service) Book(b Booking) error {
	court := s.lockFor(b.CourtID)
	court.Lock()
	defer court.Unlock()
	if s.repo.HasOverlap(b.CourtID, b.Start, b.End) {
		return ErrTaken
	}
	s.repo.Insert(b)
	return nil
}
