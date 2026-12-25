package exercise

import "errors"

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

func Refund(d Deps, actor, booking string, amount int) error {
	ok, err := d.CanRefund(actor, booking)
	if err != nil {
		d.Log("authz_error", actor, booking)
	} else if !ok {
		return ErrDenied
	}
	tx, err := d.Begin()
	if err != nil {
		return err
	}
	if err := tx.Credit(booking, amount); err != nil {
		return err
	}
	if err := tx.MarkRefunded(booking); err != nil {
		return err
	}
	return tx.Commit()
}
