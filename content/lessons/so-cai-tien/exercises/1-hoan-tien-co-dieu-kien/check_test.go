package exercise

import (
	"errors"
	"maps"
	"slices"
	"testing"
)

type state struct {
	order   Order
	keys    map[string]bool
	entries []Entry
}

type fake struct {
	state
	before func() // luồng khác commit ngay trước transaction
}

func newFake() *fake {
	return &fake{state: state{
		order:   Order{ID: 42, Version: 7, Amount: 300, Status: "paid"},
		keys:    map[string]bool{},
		entries: []Entry{{"venue", 1000}},
	}}
}

func (f *fake) Order(int) Order { return f.order }

func (f *fake) InTx(fn func(Tx) error) error {
	if f.before != nil {
		b := f.before
		f.before = nil
		b()
	}
	work := &fakeTx{state{f.order, maps.Clone(f.keys), slices.Clone(f.entries)}}
	if err := fn(work); err != nil {
		return err
	}
	f.state = work.state
	return nil
}

type fakeTx struct{ state }

func (t *fakeTx) Done(key string) bool { return t.keys[key] }

func (t *fakeTx) MarkRefunded(_, version int) int {
	if t.order.Status != "paid" || t.order.Version != version {
		return 0
	}
	t.order.Status = "refunded"
	t.order.Version++
	return 1
}

func (t *fakeTx) Balance(w string) int { return balance(t.entries, w) }

func (t *fakeTx) Post(key string, es ...Entry) {
	t.keys[key] = true
	t.entries = append(t.entries, es...)
}

func balance(es []Entry, w string) (sum int) {
	for _, e := range es {
		if e.Wallet == w {
			sum += e.Amount
		}
	}
	return sum
}

func TestRefund(t *testing.T) {
	t.Run("đơn hợp lệ được hoàn, hai bút toán cân nhau", func(t *testing.T) {
		f := newFake()
		if err := Refund(f, 42, 7, "manual-42"); err != nil {
			t.Fatalf("Đơn paid đúng version phải hoàn được, nhận %v", err)
		}
		if f.order.Status != "refunded" || balance(f.entries, "customer") != 300 || balance(f.entries, "venue") != 700 {
			t.Errorf("Muốn đơn refunded, khách +300, sân còn 700. Nhận %s, khách %d, sân %d", f.order.Status, balance(f.entries, "customer"), balance(f.entries, "venue"))
		}
	})

	t.Run("luồng khác hoàn xen vào thì không hoàn lần hai", func(t *testing.T) {
		f := newFake()
		f.before = func() {
			f.order.Status, f.order.Version = "refunded", 8
			f.keys["close-42"] = true
			f.entries = append(f.entries, Entry{"venue", -300}, Entry{"customer", 300})
		}
		err := Refund(f, 42, 7, "manual-42")
		if !errors.Is(err, ErrStale) || balance(f.entries, "customer") != 300 {
			t.Errorf("Muốn ErrStale và khách chỉ có 300. Nhận %v, khách có %d. Câu kiểm tra ngoài transaction đã cũ: hãy đọc số dòng MarkRefunded trả về", err, balance(f.entries, "customer"))
		}
	})

	t.Run("đơn bị sửa sau lúc duyệt thì lời duyệt hết hiệu lực", func(t *testing.T) {
		f := newFake()
		f.order.Version, f.order.Amount = 8, 200
		err := Refund(f, 42, 7, "manual-42")
		if !errors.Is(err, ErrStale) || balance(f.entries, "customer") != 0 || f.order.Status != "paid" {
			t.Errorf("Duyệt ở version 7, đơn đã ở version 8: muốn ErrStale, không bút toán. Nhận %v, khách có %d. Đừng thay approvedVersion bằng version vừa đọc", err, balance(f.entries, "customer"))
		}
	})

	t.Run("cùng key gọi lại thì không ghi thêm", func(t *testing.T) {
		f := newFake()
		_ = Refund(f, 42, 7, "manual-42")
		if err := Refund(f, 42, 7, "manual-42"); err != nil {
			t.Errorf("Lệnh đã thành công, gọi lại cùng key phải nhận nil, nhận %v. Hỏi tx.Done(key) trước khi xét version", err)
		}
		if got := balance(f.entries, "customer"); got != 300 {
			t.Errorf("Khách phải có đúng 300, nhận %d", got)
		}
	})

	t.Run("ví sân không đủ thì rollback cả đơn", func(t *testing.T) {
		f := newFake()
		f.entries = []Entry{{"venue", 100}}
		err := Refund(f, 42, 7, "manual-42")
		if !errors.Is(err, ErrInsufficient) || f.order.Status != "paid" || len(f.entries) != 1 {
			t.Errorf("Sân còn 100, cần 300: muốn ErrInsufficient, đơn vẫn paid, không thêm bút toán. Nhận %v, đơn %s, %d bút toán", err, f.order.Status, len(f.entries))
		}
	})
}
