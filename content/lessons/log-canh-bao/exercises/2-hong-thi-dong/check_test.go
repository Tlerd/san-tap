package exercise

import (
	"errors"
	"fmt"
	"testing"
)

var errBoom = errors.New("boom")

type fake struct {
	allow    bool
	authzErr error
	failAt   string // "begin", "credit", "mark", "commit"
	panicAt  string
	begun    int
	open     bool
	paid     int
	staged   int
	events   []string
}

func (f *fake) CanRefund(a, b string) (bool, error) { return f.allow, f.authzErr }
func (f *fake) Begin() (Tx, error) {
	if f.failAt == "begin" {
		return nil, errBoom
	}
	f.begun++
	f.open = true
	return f, nil
}
func (f *fake) Log(e, a, b string) { f.events = append(f.events, e+" "+a+" "+b) }
func (f *fake) step(name string) error {
	if f.panicAt == name {
		panic("sập ở " + name)
	}
	if f.failAt == name {
		return errBoom
	}
	return nil
}
func (f *fake) Credit(b string, n int) error { f.staged = n; return f.step("credit") }
func (f *fake) MarkRefunded(b string) error  { return f.step("mark") }
func (f *fake) Commit() error {
	f.open = false // commit lỗi thì database đã bỏ transaction
	if f.failAt == "commit" {
		f.staged = 0
		return errBoom
	}
	f.paid += f.staged
	f.staged = 0
	return nil
}
func (f *fake) Rollback() error { f.open, f.staged = false, 0; return nil }

func call(t *testing.T, f *fake, amount int) (err error) {
	t.Helper()
	defer func() {
		if r := recover(); r != nil {
			t.Errorf("Panic thoát ra ngoài Refund: %v", r)
			err = errBoom
		}
	}()
	return Refund(f, "chi", "b7", amount)
}

func events(t *testing.T, f *fake, want string) {
	t.Helper()
	if got := fmt.Sprint(f.events); got != "["+want+"]" {
		t.Errorf("Sự kiện muốn [%s], nhận %s", want, got)
	}
}

func TestRefund(t *testing.T) {
	t.Run("dịch vụ kiểm quyền lỗi thì từ chối", func(t *testing.T) {
		f := &fake{allow: true, authzErr: errBoom}
		if err := call(t, f, 100); !errors.Is(err, ErrDenied) || f.paid != 0 || f.begun != 0 {
			t.Errorf("Không kiểm được quyền thì phải ErrDenied và không mở transaction. Nhận err=%v, đã hoàn %d, mở %d transaction", err, f.paid, f.begun)
		}
		events(t, f, "authz_error chi b7")
	})
	t.Run("không có quyền hoặc số tiền sai", func(t *testing.T) {
		f := &fake{}
		if err := call(t, f, 100); !errors.Is(err, ErrDenied) || f.begun != 0 {
			t.Errorf("Bị từ chối muốn ErrDenied, nhận %v", err)
		}
		events(t, f, "authz_denied chi b7")
		f = &fake{allow: true}
		if err := call(t, f, -100); !errors.Is(err, ErrAmount) || f.begun != 0 || f.paid != 0 {
			t.Errorf("Số âm muốn ErrAmount và không đụng database, nhận %v, đã hoàn %d", err, f.paid)
		}
	})
	t.Run("thành công", func(t *testing.T) {
		f := &fake{allow: true}
		if err := call(t, f, 100); err != nil || f.paid != 100 || f.open {
			t.Errorf("Muốn nil và hoàn đúng 100, nhận err=%v, đã hoàn %d", err, f.paid)
		}
		events(t, f, "refund_ok chi b7")
	})
	t.Run("lỗi giữa chừng không để lại transaction treo", func(t *testing.T) {
		for _, at := range []string{"begin", "credit", "mark", "commit"} {
			f := &fake{allow: true, failAt: at}
			if err := call(t, f, 100); err == nil || f.paid != 0 || f.open {
				t.Errorf("Lỗi ở %s: muốn có lỗi, không hoàn tiền, không transaction treo. Nhận err=%v, đã hoàn %d, còn mở=%v", at, err, f.paid, f.open)
			}
			events(t, f, "refund_failed chi b7")
		}
	})
	t.Run("panic được chặn và hoàn tác", func(t *testing.T) {
		for _, at := range []string{"credit", "mark"} {
			f := &fake{allow: true, panicAt: at}
			if err := call(t, f, 100); err == nil || f.paid != 0 || f.open {
				t.Errorf("Panic ở %s: muốn lỗi và hoàn tác, nhận err=%v, còn mở=%v", at, err, f.open)
			}
			events(t, f, "refund_failed chi b7")
		}
	})
}
