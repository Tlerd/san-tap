package exercise

import "errors"

var (
	ErrStale        = errors.New("đơn đã đổi, cần duyệt lại")
	ErrInsufficient = errors.New("ví sân không đủ tiền")
)

type Order struct {
	ID, Version, Amount int
	Status              string // "paid" hoặc "refunded"
}

type Entry struct {
	Wallet string
	Amount int // dương là tiền vào ví, âm là tiền ra
}

type Tx interface {
	// Done cho biết lệnh mang key này đã ghi sổ chưa.
	Done(key string) bool
	// MarkRefunded đổi đơn sang "refunded" và tăng version, chỉ khi đơn
	// còn "paid" và đúng version. Trả số dòng bị sửa: 0 hoặc 1.
	MarkRefunded(orderID, version int) int
	Balance(wallet string) int
	Post(key string, entries ...Entry)
}

type Store interface {
	Order(id int) Order           // đọc ngoài transaction
	InTx(fn func(Tx) error) error // fn trả lỗi thì rollback
}

func Refund(s Store, orderID, approvedVersion int, key string) error {
	// Số tiền đọc ở ngoài vẫn an toàn: đổi số tiền thì version cũng đổi.
	order := s.Order(orderID)
	return s.InTx(func(tx Tx) error {
		if tx.Done(key) {
			return nil
		}
		if tx.MarkRefunded(orderID, approvedVersion) == 0 {
			return ErrStale
		}
		if tx.Balance("venue") < order.Amount {
			return ErrInsufficient
		}
		tx.Post(key, Entry{"venue", -order.Amount}, Entry{"customer", order.Amount})
		return nil
	})
}
