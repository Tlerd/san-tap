package exercise

import (
	"slices"
	"testing"
)

func sample() *Index {
	ix := NewIndex()
	ix.Add(1, "Sân cầu lông Bình Thạnh, có chỗ gửi xe")
	ix.Add(2, "Sân bóng đá mini Thủ Đức")
	ix.Add(3, "CLB Cầu Lông Thủ Đức")
	ix.Add(5, "San cau long gia re gan cau Binh Trieu")
	return ix
}

func check(t *testing.T, ix *Index, q string, want ...int) {
	t.Helper()
	if got := ix.Search(q); !slices.Equal(got, want) {
		t.Errorf("Tìm %q: muốn %v, nhận %v", q, want, got)
	}
}

func TestSearch(t *testing.T) {
	t.Run("gõ không dấu vẫn thấy sân có dấu", func(t *testing.T) {
		check(t, sample(), "cau long thu duc", 3)
		check(t, sample(), "da bong", 2)
	})

	t.Run("khớp đúng dấu đứng trước", func(t *testing.T) {
		check(t, sample(), "cầu lông", 1, 3, 5)
		check(t, sample(), "cau long", 5, 1, 3)
	})

	t.Run("phải chứa đủ mọi từ, thứ tự từ không quan trọng", func(t *testing.T) {
		check(t, sample(), "Đức, THỦ!", 2, 3)
		check(t, sample(), "cầu lông tennis")
		check(t, sample(), "  ,.  ")
	})

	t.Run("chỉ khớp trọn từ", func(t *testing.T) {
		check(t, sample(), "bin")
	})

	t.Run("chữ dạng tổ hợp cũng tìm được", func(t *testing.T) {
		ix := NewIndex()
		ix.Add(7, "Sa\u0302n mo\u031bi")
		check(t, ix, "san moi", 7)
		check(t, sample(), "sa\u0302n bo\u0301ng", 2)
	})

	t.Run("sửa và xóa không để lại từ cũ", func(t *testing.T) {
		ix := sample()
		ix.Add(2, "Sân pickleball Thủ Đức")
		check(t, ix, "bóng đá")
		check(t, ix, "pickleball", 2)
		ix.Remove(2)
		check(t, ix, "pickleball")
		check(t, ix, "thủ đức", 3)
	})
}
