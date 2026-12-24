package exercise

import "errors"

var (
	ErrPaid        = errors.New("đơn đã trả tiền, không sửa được")
	ErrBadDiscount = errors.New("số giảm không hợp lệ")
	ErrConflict    = errors.New("đơn đã bị người khác sửa")
)

type Booking struct {
	id       int
	price    int64
	discount int64
	paid     bool
	version  int
}

func NewBooking(id int, price int64) *Booking { return &Booking{id: id, price: price} }

func (b *Booking) Total() int64 { return b.price - b.discount }
func (b *Booking) MarkPaid()    { b.paid = true }

// addDiscount là đường ghi duy nhất vào discount.
func (b *Booking) addDiscount(off int64) error {
	if b.paid {
		return ErrPaid
	}
	if off <= 0 || b.discount+off > b.price*30/100 {
		return ErrBadDiscount
	}
	b.discount += off
	return nil
}

func (b *Booking) ApplyVoucher(off int64) error  { return b.addDiscount(off) }
func (b *Booking) StaffDiscount(off int64) error { return b.addDiscount(off) }

type Repo struct{ rows map[int]Booking }

func NewRepo() *Repo { return &Repo{rows: map[int]Booking{}} }

// Load trả một bản sao, như đọc từ database.
func (r *Repo) Load(id int) (*Booking, bool) {
	b, ok := r.rows[id]
	return &b, ok
}

func (r *Repo) Save(b *Booking) error {
	if old, ok := r.rows[b.id]; ok && old.version != b.version {
		return ErrConflict
	}
	b.version++
	r.rows[b.id] = *b
	return nil
}
