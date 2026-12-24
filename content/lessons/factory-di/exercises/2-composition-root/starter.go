package exercise

import "fmt"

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

type memStore struct{ rows []Booking }

func (m *memStore) Save(b Booking) error { m.rows = append(m.rows, b); return nil }
func (m *memStore) Count() int           { return len(m.rows) }

// Bản cũ: kho toàn cục, kit cố định.
var sharedStore = &memStore{}

type Service struct{}

func NewService(store Store, kit Kit) *Service { return &Service{} }

func (s *Service) Book(court int, amount int64) (string, error) {
	kit := TestKit{}
	txn, _ := kit.Charge(amount)
	if err := sharedStore.Save(Booking{court, amount, txn}); err != nil {
		return "", err
	}
	return kit.ReceiptNo(sharedStore.Count()), nil
}

func Wire(env, key string, store Store) (*Service, error) {
	return NewService(store, TestKit{}), nil
}
