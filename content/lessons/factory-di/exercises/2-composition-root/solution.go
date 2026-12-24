package exercise

import (
	"errors"
	"fmt"
)

type Booking struct {
	Court  int
	Amount int64
	Txn    string
}

type Store interface {
	Save(b Booking) error
	Count() int
}

// Kit: các phần thanh toán phải đi cùng nhau.
type Kit interface {
	Charge(amount int64) (txn string, err error)
	ReceiptNo(seq int) string
}

type LiveKit struct{ Key string }

func (LiveKit) Charge(amount int64) (string, error) { return "live-txn", nil }
func (LiveKit) ReceiptNo(seq int) string            { return fmt.Sprintf("HD-%04d", seq) }

type TestKit struct{}

func (TestKit) Charge(amount int64) (string, error) { return "test-txn", nil }
func (TestKit) ReceiptNo(seq int) string            { return fmt.Sprintf("TEST-%04d", seq) }

type Service struct {
	store Store
	kit   Kit
}

func NewService(store Store, kit Kit) *Service { return &Service{store: store, kit: kit} }

func (s *Service) Book(court int, amount int64) (string, error) {
	txn, err := s.kit.Charge(amount)
	if err != nil {
		return "", err
	}
	if err := s.store.Save(Booking{court, amount, txn}); err != nil {
		return "", err
	}
	return s.kit.ReceiptNo(s.store.Count()), nil
}

func Wire(env, key string, store Store) (*Service, error) {
	switch env {
	case "production":
		if key == "" {
			return nil, errors.New("production cần khóa cổng thanh toán")
		}
		return NewService(store, LiveKit{Key: key}), nil
	case "sandbox":
		return NewService(store, TestKit{}), nil
	}
	return nil, fmt.Errorf("môi trường lạ %q", env)
}
