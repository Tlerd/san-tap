package exercise

import "errors"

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
	repo Repo
}

func NewService(repo Repo) *Service {
	return &Service{repo: repo}
}

func (s *Service) Book(b Booking) error {
	if s.repo.HasOverlap(b.CourtID, b.Start, b.End) {
		return ErrTaken
	}
	s.repo.Insert(b)
	return nil
}
