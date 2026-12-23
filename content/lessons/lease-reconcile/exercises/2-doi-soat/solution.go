package exercise

import (
	"errors"
	"fmt"
	"slices"
	"time"
)

// ---- Phần cho sẵn, không cần sửa ----

type State string

const (
	Pending   State = "pending"
	Unknown   State = "unknown"
	Succeeded State = "succeeded"
	Failed    State = "failed"
	Refunding State = "refunding"
	Refunded  State = "refunded"
)

type Payment struct {
	ID, BookingID int
	State         State
	CreatedAt     time.Time
}

type Store struct {
	Payments map[int]*Payment
	// HoldAlive: giữ chỗ còn hiệu lực (hoặc đã xác nhận cho chính đơn này).
	HoldAlive map[int]bool
	Confirmed map[int]bool
}

// List trả bản sao các thanh toán theo ID tăng dần.
func (s *Store) List() []Payment {
	var out []Payment
	for _, p := range s.Payments {
		out = append(out, *p)
	}
	slices.SortFunc(out, func(a, b Payment) int { return a.ID - b.ID })
	return out
}

// Transition là "so rồi đổi": chỉ đổi khi trạng thái hiện tại đúng là from.
func (s *Store) Transition(id int, from, to State) bool {
	p := s.Payments[id]
	if p == nil || p.State != from {
		return false
	}
	p.State = to
	return true
}

// ConfirmHold xác nhận đơn đặt sân. false nghĩa là giữ chỗ đã hết. Gọi lại vẫn an toàn.
func (s *Store) ConfirmHold(bookingID int) bool {
	if !s.HoldAlive[bookingID] {
		return false
	}
	s.Confirmed[bookingID] = true
	return true
}

type Gateway interface {
	// Lookup trả "succeeded", "failed" hoặc "none" (cổng chưa có giao dịch).
	Lookup(paymentID int) (string, error)
	Refund(key string, paymentID int) error
}

const staleAfter = 5 * time.Minute

var ErrGateway = errors.New("cổng thanh toán lỗi")

// ---- Phần của bạn ----

func Reconcile(s *Store, g Gateway, now time.Time) error {
	var errs []error
	refund := func(id int) {
		if err := g.Refund(fmt.Sprintf("refund-%d", id), id); err != nil {
			errs = append(errs, fmt.Errorf("refund %d: %w", id, err))
			return
		}
		s.Transition(id, Refunding, Refunded)
	}
	for _, p := range s.List() {
		switch p.State {
		case Refunding:
			refund(p.ID)
			continue
		case Pending, Unknown:
		default:
			continue
		}
		status, err := g.Lookup(p.ID)
		if err != nil {
			errs = append(errs, fmt.Errorf("lookup %d: %w", p.ID, err))
			continue
		}
		switch status {
		case "succeeded":
			if s.ConfirmHold(p.BookingID) {
				s.Transition(p.ID, p.State, Succeeded)
			} else if s.Transition(p.ID, p.State, Refunding) {
				refund(p.ID)
			}
		case "failed":
			s.Transition(p.ID, p.State, Failed)
		case "none":
			if now.Sub(p.CreatedAt) >= staleAfter {
				s.Transition(p.ID, Pending, Unknown)
			}
		}
	}
	return errors.Join(errs...)
}
