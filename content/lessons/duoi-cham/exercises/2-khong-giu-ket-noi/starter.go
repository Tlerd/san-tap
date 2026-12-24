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
}

func New(store Store, partner Partner, timeout time.Duration, maxCalls int) *Service {
	return &Service{store: store, partner: partner, timeout: timeout}
}

func (s *Service) Book(ctx context.Context, court int) (int, error) {
	var id int
	err := s.store.InTx(func(tx Tx) error {
		var err error
		if id, err = tx.Insert(court); err != nil {
			return err
		}
		receipt, err := s.partner.Issue(ctx, id)
		if err != nil {
			return err
		}
		tx.SetReceipt(id, receipt)
		return nil
	})
	return id, err
}
