package exercise

import (
	"slices"
	"testing"
)

// at tạo Snowflake ở ngày thứ day sau mốc.
func at(day, seq int64) int64 { return (day*24*60*60*1000)<<22 | seq }

// store giả: danh sách mã tin, và ghi lại các bucket đã bị đọc.
type store struct {
	ids  []int64
	read []int64
}

func (s *store) fetch(_, bucket, before int64, limit int) []int64 {
	s.read = append(s.read, bucket)
	var out []int64
	for _, id := range s.ids {
		if (id>>22)/bucketMs == bucket && id < before {
			out = append(out, id)
		}
	}
	slices.SortFunc(out, func(a, b int64) int { return int(b - a) })
	return out[:max(0, min(limit, len(out)))]
}

func TestBuckets(t *testing.T) {
	t.Run("bucket tính từ phần thời gian của mã", func(t *testing.T) {
		for _, c := range []struct{ day, want int64 }{{0, 0}, {9, 0}, {10, 1}, {95, 9}} {
			if got := Bucket(at(c.day, 7)); got != c.want {
				t.Errorf("Ngày %d phải thuộc bucket %d, nhận %d. Nhớ dịch phải 22 bit", c.day, c.want, got)
			}
		}
	})
	t.Run("thiếu tin thì lùi sang bucket trước và giữ thứ tự mới nhất trước", func(t *testing.T) {
		s := &store{ids: []int64{at(3, 1), at(14, 1), at(25, 1), at(26, 1)}}
		got := Recent(at(1, 0), at(29, 0), 3, s.fetch)
		want := []int64{at(26, 1), at(25, 1), at(14, 1)}
		if !slices.Equal(got, want) {
			t.Errorf("Muốn %v, nhận %v", want, got)
		}
	})
	t.Run("đủ số thì dừng, không đọc thêm bucket", func(t *testing.T) {
		s := &store{ids: []int64{at(25, 1), at(26, 1), at(3, 1)}}
		got := Recent(at(1, 0), at(29, 0), 2, s.fetch)
		if len(got) != 2 || len(s.read) != 1 {
			t.Errorf("Muốn 2 tin chỉ từ 1 bucket, nhận %d tin, đã đọc bucket %v", len(got), s.read)
		}
	})
	t.Run("kênh vắng thì dừng ở bucket lúc kênh được tạo", func(t *testing.T) {
		s := &store{ids: []int64{at(52, 1)}}
		got := Recent(at(41, 0), at(69, 0), 50, s.fetch)
		if len(got) != 1 {
			t.Errorf("Muốn 1 tin, nhận %d", len(got))
		}
		if !slices.Equal(s.read, []int64{6, 5, 4}) {
			t.Errorf("Phải đọc đúng bucket 6, 5, 4, đã đọc %v", s.read)
		}
	})
	t.Run("không trả tin từ mốc before trở về sau", func(t *testing.T) {
		s := &store{ids: []int64{at(5, 1), at(5, 2), at(5, 3)}}
		got := Recent(at(1, 0), at(5, 2), 10, s.fetch)
		if !slices.Equal(got, []int64{at(5, 1)}) {
			t.Errorf("Chỉ tin nhỏ hơn before, muốn 1 tin, nhận %v", got)
		}
	})
}
