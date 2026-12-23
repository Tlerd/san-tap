package exercise

import (
	"errors"
	"maps"
	"testing"
)

func seeded() (*Shard, *Shard) {
	src, dst := NewShard(7, true), NewShard(0, false)
	for i := 1; i <= 3; i++ {
		_ = src.Put(7, i, "19:00")
	}
	return src, dst
}

func snapshot(s *Shard) []Row {
	var out []Row
	for _, r := range s.Rows {
		out = append(out, r)
	}
	return out
}

func TestMigrate(t *testing.T) {
	t.Run("lô backfill cũ không đè bản mới", func(t *testing.T) {
		src, dst := seeded()
		old := snapshot(src)
		_ = src.Put(7, 2, "20:00")
		Drain(src, dst)
		for _, r := range old {
			Copy(dst, r)
		}
		if got := dst.Rows[2].Slot; got != "20:00" {
			t.Errorf("Booking 2 đã đổi sang 20:00, lô cũ tới sau làm thành %q. So version trước khi ghi", got)
		}
	})
	t.Run("lô backfill cũ không làm sống lại đơn đã xóa", func(t *testing.T) {
		src, dst := seeded()
		old := snapshot(src)
		_ = src.Remove(7, 1)
		Drain(src, dst)
		for _, r := range old {
			Copy(dst, r)
		}
		if r, ok := dst.Rows[1]; ok {
			t.Errorf("Booking 1 đã xóa nhưng sống lại: %+v. Cần bia mộ ở đích", r)
		}
	})
	t.Run("xóa đơn đã chép thì đích cũng xóa", func(t *testing.T) {
		src, dst := seeded()
		for _, r := range snapshot(src) {
			Copy(dst, r)
		}
		_ = src.Remove(7, 3)
		Drain(src, dst)
		if _, ok := dst.Rows[3]; ok {
			t.Error("Đơn 3 đã xóa ở nguồn mà đích còn giữ")
		}
		if len(src.Log) != 0 {
			t.Errorf("Drain xong log phải rỗng, còn %d", len(src.Log))
		}
	})
	t.Run("đơn tạo lại sau khi xóa vẫn sang đích", func(t *testing.T) {
		src, dst := seeded()
		_ = src.Remove(7, 1)
		Drain(src, dst)
		_ = src.Put(7, 1, "21:00")
		Drain(src, dst)
		if dst.Rows[1].Slot != "21:00" {
			t.Errorf("Muốn đích có đơn 1 lúc 21:00, nhận %+v", dst.Rows[1])
		}
	})
	t.Run("shard chưa mở và epoch cũ đều từ chối", func(t *testing.T) {
		src, dst := seeded()
		if err := dst.Put(0, 9, "x"); !errors.Is(err, ErrMoved) {
			t.Errorf("Đích chưa cutover không được nhận ghi của app, nhận %v", err)
		}
		if err := src.Put(6, 9, "x"); !errors.Is(err, ErrMoved) {
			t.Errorf("Epoch 6 cũ hơn 7, muốn ErrMoved, nhận %v", err)
		}
	})
	t.Run("cutover thành công chuyển quyền bằng epoch mới", func(t *testing.T) {
		src, dst := seeded()
		for _, r := range snapshot(src) {
			Copy(dst, r)
		}
		_ = src.Put(7, 4, "18:00")
		if err := Cutover(src, dst); err != nil {
			t.Fatalf("Muốn cutover được, nhận %v. Nhớ Drain trước khi đối soát", err)
		}
		if !maps.Equal(src.Rows, dst.Rows) {
			t.Errorf("Hai bên lệch: %v và %v", src.Rows, dst.Rows)
		}
		if err := src.Put(7, 5, "x"); !errors.Is(err, ErrMoved) {
			t.Errorf("Instance dùng danh bạ cũ ghi vào nguồn phải bị từ chối, nhận %v", err)
		}
		if err := dst.Put(7, 5, "x"); !errors.Is(err, ErrMoved) {
			t.Errorf("Epoch cũ ở đích cũng bị từ chối, nhận %v", err)
		}
		if err := dst.Put(8, 5, "x"); err != nil {
			t.Errorf("Epoch mới 8 ở đích phải ghi được, nhận %v", err)
		}
	})
	t.Run("đối soát lệch thì lui lại", func(t *testing.T) {
		src, dst := seeded()
		for _, r := range snapshot(src) {
			Copy(dst, r)
		}
		src.Log = nil
		dst.Rows[2] = Row{ID: 2, Version: 99, Slot: "hỏng"}
		if err := Cutover(src, dst); !errors.Is(err, ErrMismatch) {
			t.Fatalf("Muốn ErrMismatch, nhận %v", err)
		}
		if dst.Open {
			t.Error("Đích không được mở khi đối soát lệch")
		}
		if err := src.Put(7, 9, "x"); err != nil {
			t.Errorf("Nguồn phải nhận ghi lại sau khi hủy, nhận %v", err)
		}
	})
}
