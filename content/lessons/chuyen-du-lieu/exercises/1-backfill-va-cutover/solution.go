package exercise

import (
	"errors"
	"maps"
)

var (
	ErrMoved    = errors.New("dữ liệu đã chuyển, đọc lại danh bạ")
	ErrMismatch = errors.New("đối soát lệch, hủy cutover")
)

type Row struct {
	ID, Version int
	Slot        string
}

type Change struct{ ID int }

type Shard struct {
	Rows  map[int]Row
	Gone  map[int]int // bia mộ: id -> version lúc xóa
	Log   []Change
	Epoch int
	Open  bool // có nhận ghi của app không
}

func NewShard(epoch int, open bool) *Shard {
	return &Shard{Rows: map[int]Row{}, Gone: map[int]int{}, Epoch: epoch, Open: open}
}

func (s *Shard) Put(epoch, id int, slot string) error {
	if err := s.check(epoch); err != nil {
		return err
	}
	v := max(s.Rows[id].Version, s.Gone[id]) + 1
	delete(s.Gone, id)
	s.Rows[id] = Row{ID: id, Version: v, Slot: slot}
	s.Log = append(s.Log, Change{id})
	return nil
}

func (s *Shard) Remove(epoch, id int) error {
	if err := s.check(epoch); err != nil {
		return err
	}
	if r, ok := s.Rows[id]; ok {
		s.Gone[id] = r.Version + 1
		delete(s.Rows, id)
		s.Log = append(s.Log, Change{id})
	}
	return nil
}

// ---- phần bạn viết ----

func (s *Shard) check(epoch int) error {
	if !s.Open || epoch != s.Epoch {
		return ErrMoved
	}
	return nil
}

func Copy(dst *Shard, r Row) {
	if v, gone := dst.Gone[r.ID]; gone && r.Version <= v {
		return
	}
	if old, ok := dst.Rows[r.ID]; ok && r.Version <= old.Version {
		return
	}
	delete(dst.Gone, r.ID)
	dst.Rows[r.ID] = r
}

func Drain(src, dst *Shard) {
	for _, c := range src.Log {
		if r, ok := src.Rows[c.ID]; ok {
			Copy(dst, r)
			continue
		}
		v := src.Gone[c.ID]
		if old, ok := dst.Rows[c.ID]; ok && old.Version >= v {
			continue
		}
		delete(dst.Rows, c.ID)
		dst.Gone[c.ID] = max(dst.Gone[c.ID], v)
	}
	src.Log = nil
}

func Cutover(src, dst *Shard) error {
	src.Open = false
	Drain(src, dst)
	if !maps.Equal(src.Rows, dst.Rows) {
		src.Open = true
		return ErrMismatch
	}
	dst.Epoch = src.Epoch + 1
	dst.Open = true
	return nil
}
