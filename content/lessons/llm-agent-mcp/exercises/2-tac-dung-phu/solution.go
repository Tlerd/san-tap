package exercise

import (
	"errors"
	"fmt"
	"sync"
)

var (
	ErrNotFound     = errors.New("không có đơn này")
	ErrNeedApproval = errors.New("cần người duyệt")
)

type Order struct {
	UserID int
	Amount int
}

type Refunder struct {
	Orders    map[int]Order
	AutoLimit int
	Gateway   func(key string, amount int) error

	mu   sync.Mutex
	done map[int]bool
}

func (r *Refunder) Refund(userID, orderID, approved int) error {
	o, ok := r.Orders[orderID]
	if !ok || o.UserID != userID {
		return ErrNotFound
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.done[orderID] {
		return nil
	}
	if o.Amount > r.AutoLimit && approved != o.Amount {
		return ErrNeedApproval
	}
	if err := r.Gateway(fmt.Sprintf("refund:%d", orderID), o.Amount); err != nil {
		return err
	}
	if r.done == nil {
		r.done = map[int]bool{}
	}
	r.done[orderID] = true
	return nil
}
