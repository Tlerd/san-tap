package exercise

import (
	"errors"
	"slices"
	"testing"
)

type fake struct {
	stock    []int
	orders   int
	inTx     bool
	quoteIn  bool // Quote bị gọi giữa transaction
	quoteErr error
	log      []string
	tried    []int
}

func (f *fake) Quote(int) (int, error) {
	f.quoteIn = f.quoteIn || f.inTx
	return 15, f.quoteErr
}

func (f *fake) InTx(fn func(Tx) error) error {
	stock, orders := slices.Clone(f.stock), f.orders
	f.inTx = true
	defer func() { f.inTx = false }()
	if err := fn(f); err != nil {
		f.stock, f.orders = stock, orders
		return err
	}
	return nil
}

func (f *fake) InsertOrder(int, int) {
	f.orders++
	f.log = append(f.log, "insert")
}

func (f *fake) Take(b int) bool {
	f.tried = append(f.tried, b)
	f.log = append(f.log, "take")
	if b < 0 || b >= len(f.stock) || f.stock[b] == 0 {
		return false
	}
	f.stock[b]--
	return true
}

func total(s []int) (n int) {
	for _, v := range s {
		n += v
	}
	return n
}

func TestCheckout(t *testing.T) {
	t.Run("gọi tính phí ngoài transaction", func(t *testing.T) {
		f := &fake{stock: []int{5, 5, 5, 5}}
		if err := Checkout(f, f, 1, 4, 0); err != nil {
			t.Fatalf("Kho còn hàng: muốn mua được, nhận %v", err)
		}
		if f.quoteIn {
			t.Error("Quote bị gọi trong transaction: mọi người mua khác phải chờ theo lời gọi chậm này")
		}
	})

	t.Run("trừ kho là việc cuối cùng", func(t *testing.T) {
		f := &fake{stock: []int{5, 5, 5, 5}}
		_ = Checkout(f, f, 1, 4, 0)
		if !slices.Equal(f.log, []string{"insert", "take"}) {
			t.Errorf("Muốn chèn đơn rồi mới trừ kho, nhận thứ tự %v", f.log)
		}
	})

	t.Run("ngăn được chọn hết thì thử ngăn khác", func(t *testing.T) {
		f := &fake{stock: []int{0, 0, 3, 0}}
		err := Checkout(f, f, 1, 4, 0)
		if err != nil || total(f.stock) != 2 || f.orders != 1 {
			t.Errorf("Ngăn 2 còn 3 suất: muốn 1 đơn và còn 2 suất. Nhận lỗi %v, %d đơn, còn %d. Đừng báo hết sau một ngăn", err, f.orders, total(f.stock))
		}
	})

	t.Run("quay vòng về các ngăn đứng trước điểm bắt đầu", func(t *testing.T) {
		f := &fake{stock: []int{1, 0, 0, 0}}
		err := Checkout(f, f, 1, 4, 2)
		if err != nil || total(f.stock) != 0 {
			t.Errorf("Bắt đầu ở ngăn 2, chỉ ngăn 0 còn hàng: muốn mua được. Nhận %v, còn %d suất", err, total(f.stock))
		}
	})

	t.Run("mọi ngăn hết thì báo hết và không còn đơn", func(t *testing.T) {
		f := &fake{stock: []int{0, 0, 0, 0}}
		err := Checkout(f, f, 1, 4, 1)
		got := slices.Clone(f.tried)
		slices.Sort(got)
		if !errors.Is(err, ErrSoldOut) || f.orders != 0 || !slices.Equal(got, []int{0, 1, 2, 3}) {
			t.Errorf("Muốn ErrSoldOut, 0 đơn, thử đủ 4 ngăn mỗi ngăn một lần. Nhận %v, %d đơn, đã thử %v", err, f.orders, f.tried)
		}
	})

	t.Run("tính phí lỗi thì không chèn và không trừ", func(t *testing.T) {
		down := errors.New("cổng phí lỗi")
		f := &fake{stock: []int{2, 2}, quoteErr: down}
		err := Checkout(f, f, 1, 2, 0)
		if !errors.Is(err, down) || f.orders != 0 || total(f.stock) != 4 {
			t.Errorf("Muốn trả đúng lỗi của Quote, 0 đơn, kho còn 4. Nhận %v, %d đơn, còn %d", err, f.orders, total(f.stock))
		}
	})
}
