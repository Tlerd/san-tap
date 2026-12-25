package exercise

import (
	"errors"
	"fmt"
)

var (
	ErrDenied = errors.New("không được phép")
	ErrAmount = errors.New("số tiền không hợp lệ")
)

type Tx interface {
	Credit(booking string, amount int) error
	MarkRefunded(booking string) error
	Commit() error
	Rollback() error
}

type Deps interface {
	CanRefund(actor, booking string) (bool, error)
	Begin() (Tx, error)
	Log(event, actor, booking string)
}

func Refund(d Deps, actor, booking string, amount int) (err error) {
	if amount <= 0 {
		return ErrAmount
	}
	ok, err := d.CanRefund(actor, booking)
	if err != nil {
		d.Log("authz_error", actor, booking)
		return ErrDenied
	}
	if !ok {
		d.Log("authz_denied", actor, booking)
		return ErrDenied
	}
	tx, err := d.Begin()
	if err != nil {
		d.Log("refund_failed", actor, booking)
		return err
	}
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("refund panic: %v", r)
		}
		if err != nil {
			_ = tx.Rollback()
			d.Log("refund_failed", actor, booking)
			return
		}
		d.Log("refund_ok", actor, booking)
	}()
	if err := tx.Credit(booking, amount); err != nil {
		return err
	}
	if err := tx.MarkRefunded(booking); err != nil {
		return err
	}
	return tx.Commit()
}
