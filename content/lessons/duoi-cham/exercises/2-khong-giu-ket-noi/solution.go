package exercise

import (
	"context"
	"time"
)

type Tx interface {
	Insert(court int) (int, error)
	SetReceipt(id int, receipt string)
}

type Store interface {
	// InTx giữ một kết nối trong pool cho tới khi fn trả về.
	InTx(fn func(Tx) error) error
}

type Partner interface {
	Issue(ctx context.Context, id int) (string, error)
}

type Service struct {
	store   Store
	partner Partner
	timeout time.Duration
	slots   chan struct{}
}

func New(store Store, partner Partner, timeout time.Duration, maxCalls int) *Service {
	return &Service{store: store, partner: partner, timeout: timeout, slots: make(chan struct{}, maxCalls)}
}

func (s *Service) Book(ctx context.Context, court int) (int, error) {
	var id int
	if err := s.store.InTx(func(tx Tx) error {
		var err error
		id, err = tx.Insert(court)
		return err
	}); err != nil {
		return 0, err
	}

	select {
	case s.slots <- struct{}{}:
		defer func() { <-s.slots }()
	default:
		return id, nil
	}

	c, cancel := context.WithTimeout(ctx, s.timeout)
	defer cancel()
	receipt, err := s.partner.Issue(c, id)
	if err != nil {
		return id, nil
	}
	// Booking đã commit: ghi phiếu thu lỗi thì job dọn dòng pending làm lại.
	_ = s.store.InTx(func(tx Tx) error {
		tx.SetReceipt(id, receipt)
		return nil
	})
	return id, nil
}
