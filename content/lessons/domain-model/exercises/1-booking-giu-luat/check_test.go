package exercise

import (
	"errors"
	"testing"
)

func TestBooking(t *testing.T) {
	ops := map[string]func(*Booking, int64) error{"voucher": (*Booking).ApplyVoucher, "chủ sân giảm": (*Booking).StaffDiscount}

	t.Run("đơn đã trả tiền không giảm được bằng cách nào", func(t *testing.T) {
		for name, op := range ops {
			b := NewBooking(1, 200_000)
			b.MarkPaid()
			if err := op(b, 10_000); !errors.Is(err, ErrPaid) || b.Total() != 200_000 {
				t.Errorf("%s: muốn ErrPaid và tổng 200000, nhận %v, tổng %d", name, err, b.Total())
			}
		}
	})
	t.Run("trần 30 phần trăm tính trên tổng giảm", func(t *testing.T) {
		b := NewBooking(1, 200_000)
		if err := b.ApplyVoucher(40_000); err != nil {
			t.Fatalf("Giảm 40000 là hợp lệ: %v", err)
		}
		if err := b.StaffDiscount(30_000); !errors.Is(err, ErrBadDiscount) || b.Total() != 160_000 {
			t.Errorf("Giảm thêm 30000 thành 35%%: muốn ErrBadDiscount và tổng 160000, nhận %v, tổng %d", err, b.Total())
		}
		if err := b.StaffDiscount(20_000); err != nil || b.Total() != 140_000 {
			t.Errorf("Giảm thêm 20000 là đúng trần: nhận %v, tổng %d", err, b.Total())
		}
	})
	t.Run("số giảm âm hoặc bằng 0 bị từ chối", func(t *testing.T) {
		for name, op := range ops {
			for _, off := range []int64{0, -5_000} {
				b := NewBooking(1, 200_000)
				if err := op(b, off); !errors.Is(err, ErrBadDiscount) || b.Total() != 200_000 {
					t.Errorf("%s(%d): muốn ErrBadDiscount, nhận %v, tổng %d", name, off, err, b.Total())
				}
			}
		}
	})
	t.Run("bản nạp cũ không ghi đè được", func(t *testing.T) {
		r := NewRepo()
		if err := r.Save(NewBooking(7, 200_000)); err != nil {
			t.Fatalf("Lưu lần đầu: %v", err)
		}
		a, _ := r.Load(7)
		b, _ := r.Load(7)
		a.MarkPaid()
		if err := r.Save(a); err != nil {
			t.Fatalf("Người lưu trước phải được: %v", err)
		}
		_ = b.ApplyVoucher(20_000)
		if err := r.Save(b); !errors.Is(err, ErrConflict) {
			t.Errorf("Bản nạp trước khi đơn được trả tiền: muốn ErrConflict, nhận %v", err)
		}
		now, _ := r.Load(7)
		if now.Total() != 200_000 {
			t.Errorf("Đơn đã trả không được đổi tổng, nhận %d", now.Total())
		}
	})
	t.Run("lưu tiếp cùng một bản sau khi lưu thành công", func(t *testing.T) {
		r := NewRepo()
		b := NewBooking(9, 100_000)
		if err := errors.Join(r.Save(b), r.Save(b)); err != nil {
			t.Errorf("Save phải tăng version của cả bản đang cầm: %v", err)
		}
	})
}
