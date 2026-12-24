package exercise

import (
	"errors"
	"testing"
)

type memory struct {
	row    Row
	before func() // chạy một lần ngay trước Swap, giả một consumer khác chen vào
}

func (m *memory) Get(string) Row { return m.row }
func (m *memory) Swap(_ string, old int, r Row) bool {
	if f := m.before; f != nil {
		m.before = nil
		f()
	}
	if m.row.Version != old {
		return false
	}
	m.row = r
	return true
}

func noSource(string) (Row, error) { return Row{}, errors.New("không được gọi nguồn ở đây") }

func snap(v, joined int) Event { return Event{"t1", "snapshot", v, joined} }
func delta(v, change int) Event { return Event{"t1", "delta", v, change} }

func TestApply(t *testing.T) {
	check := func(t *testing.T, m *memory, src Source, e Event, want Outcome, row Row) {
		t.Helper()
		got, err := Apply(m, src, e)
		if err != nil || got != want || m.row != row {
			t.Fatalf("Tin %s v%d (%d): muốn %s, dòng %+v. Nhận %s, dòng %+v, lỗi %v", e.Kind, e.Version, e.Joined, want, row, got, m.row, err)
		}
	}
	t.Run("tin cũ và tin lặp bị bỏ", func(t *testing.T) {
		m := &memory{row: Row{8, 5}}
		check(t, m, noSource, snap(7, 2), Stale, Row{8, 5})
		check(t, m, noSource, snap(8, 2), Stale, Row{8, 5})
		check(t, m, noSource, delta(8, 1), Stale, Row{8, 5})
	})
	t.Run("snapshot nhảy cóc vẫn ghi, delta kế tiếp thì cộng", func(t *testing.T) {
		m := &memory{}
		check(t, m, noSource, snap(3, 2), Applied, Row{3, 2})
		check(t, m, noSource, delta(4, 1), Applied, Row{4, 3})
		check(t, m, noSource, delta(5, -1), Applied, Row{5, 2})
	})
	t.Run("delta nhảy cóc thì tải lại chứ không cộng", func(t *testing.T) {
		m := &memory{row: Row{5, 2}}
		src := func(string) (Row, error) { return Row{9, 4}, nil }
		check(t, m, src, delta(7, 1), Reloaded, Row{9, 4})
		check(t, m, noSource, delta(8, 1), Stale, Row{9, 4})
	})
	t.Run("nguồn lỗi hoặc còn cũ thì không ghi", func(t *testing.T) {
		m := &memory{row: Row{5, 2}}
		down := func(string) (Row, error) { return Row{}, errors.New("nguồn đang tắt") }
		if _, err := Apply(m, down, delta(7, 1)); err == nil || m.row != (Row{5, 2}) {
			t.Fatalf("Nguồn lỗi: phải trả lỗi để tin được giao lại, dòng giữ nguyên. Lỗi %v, dòng %+v", err, m.row)
		}
		check(t, m, func(string) (Row, error) { return Row{4, 1}, nil }, delta(7, 1), Stale, Row{5, 2})
	})
	t.Run("người khác ghi bản mới hơn giữa đọc và ghi", func(t *testing.T) {
		m := &memory{row: Row{5, 2}}
		m.before = func() { m.row = Row{8, 6} }
		check(t, m, noSource, snap(7, 3), Stale, Row{8, 6})
	})
	t.Run("người khác ghi bản cũ hơn giữa đọc và ghi thì thử lại", func(t *testing.T) {
		m := &memory{row: Row{5, 2}}
		m.before = func() { m.row = Row{6, 3} }
		check(t, m, noSource, snap(7, 4), Applied, Row{7, 4})
	})
}
