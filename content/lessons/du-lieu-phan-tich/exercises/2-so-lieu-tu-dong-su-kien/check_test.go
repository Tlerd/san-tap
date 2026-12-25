package exercise

import "testing"

func run(cs ...Change) *Rollup {
	r := NewRollup()
	for _, c := range cs {
		r.Apply(c)
	}
	return r
}

func want(t *testing.T, r *Rollup, day string, n int) {
	t.Helper()
	if got := r.Total(day); got != n {
		t.Errorf("Tổng ngày %s: muốn %d, nhận %d", day, n, got)
	}
}

func TestRollup(t *testing.T) {
	paid := Change{ID: 1, LSN: 10, Day: "d1", Paid: true, Amount: 200}

	t.Run("sự kiện gửi lại không cộng hai lần", func(t *testing.T) {
		want(t, run(paid, paid, paid), "d1", 200)
	})

	t.Run("sửa tiền và chuyển ngày", func(t *testing.T) {
		r := run(paid, Change{ID: 1, LSN: 20, Day: "d2", Paid: true, Amount: 250})
		want(t, r, "d1", 0)
		want(t, r, "d2", 250)
	})

	t.Run("chưa thu tiền thì không tính, thu rồi mới tính", func(t *testing.T) {
		unpaid := Change{ID: 2, LSN: 5, Day: "d1", Amount: 300}
		want(t, run(unpaid), "d1", 0)
		want(t, run(unpaid, Change{ID: 2, LSN: 8, Day: "d1", Paid: true, Amount: 300}, paid), "d1", 500)
	})

	t.Run("sự kiện cũ tới muộn bị bỏ qua", func(t *testing.T) {
		r := run(Change{ID: 1, LSN: 20, Day: "d1", Paid: false, Amount: 200}, paid)
		want(t, r, "d1", 0)
	})

	t.Run("đơn đã xóa không sống lại", func(t *testing.T) {
		r := run(paid, Change{ID: 1, LSN: 30, Deleted: true}, paid, Change{ID: 1, LSN: 25, Day: "d1", Paid: true, Amount: 200})
		want(t, r, "d1", 0)
	})

	t.Run("hai đơn khác nhau cùng ngày cộng lại", func(t *testing.T) {
		want(t, run(paid, Change{ID: 3, LSN: 11, Day: "d1", Paid: true, Amount: 100}), "d1", 300)
	})
}
