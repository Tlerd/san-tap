package exercise

import "errors"

var ErrSoldOut = errors.New("đã hết suất")

type Tx interface {
	InsertOrder(userID, fee int)
	// Take trừ 1 suất của ngăn nếu ngăn còn hàng, và khóa dòng ngăn đó
	// tới khi transaction kết thúc. Trả false khi ngăn đã hết.
	Take(bucket int) bool
}

type Store interface {
	InTx(fn func(Tx) error) error // fn trả lỗi thì rollback
}

type Pricing interface {
	Quote(userID int) (int, error) // gọi dịch vụ ngoài, chậm
}

func Checkout(s Store, p Pricing, userID, buckets, start int) error {
	fee, err := p.Quote(userID)
	if err != nil {
		return err
	}
	return s.InTx(func(tx Tx) error {
		tx.InsertOrder(userID, fee)
		for i := range buckets {
			if tx.Take((start + i) % buckets) {
				return nil
			}
		}
		return ErrSoldOut
	})
}
