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

// Refund hiện làm đúng những gì model bảo.
func (r *Refunder) Refund(userID, orderID, approved int) error {
	return r.Gateway(fmt.Sprintf("refund:%d", orderID), r.Orders[orderID].Amount)
}
