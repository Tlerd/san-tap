package exercise

import (
	"math"
	"slices"
	"strings"
	"testing"
)

func corpus(texts ...string) map[int][]string {
	docs := map[int][]string{}
	for i, s := range texts {
		docs[i+1] = strings.Fields(s)
	}
	return docs
}

func ids(hits []Hit) []int {
	var out []int
	for _, h := range hits {
		out = append(out, h.ID)
	}
	return out
}

func TestRank(t *testing.T) {
	t.Run("từ hiếm nặng hơn từ phổ biến", func(t *testing.T) {
		docs := corpus("san san co", "pickleball moi co", "san bong co", "san cau co")
		got := ids(Rank(docs, []string{"san", "pickleball"}))
		if len(got) != 4 || got[0] != 2 {
			t.Errorf("Tài liệu có từ hiếm phải đứng đầu, nhận %v", got)
		}
	})

	t.Run("lặp nhiều lần thì bão hòa", func(t *testing.T) {
		docs := corpus("san san san san san san san san", "san cau a b c d e f", "x y z t u v w q")
		hits := Rank(docs, []string{"san"})
		if len(hits) != 2 || hits[0].ID != 1 || hits[0].Score >= 3*hits[1].Score {
			t.Errorf("8 lần không được gấp nhiều lần 1 lần (dưới 3 lần), nhận %+v", hits)
		}
	})

	t.Run("tài liệu dài bị giảm điểm", func(t *testing.T) {
		docs := corpus("san pickleball a b c d e f g h i j", "san pickleball")
		if got := ids(Rank(docs, []string{"pickleball"})); !slices.Equal(got, []int{2, 1}) {
			t.Errorf("Cùng 1 lần khớp, bản ngắn đứng trước: muốn [2 1], nhận %v", got)
		}
	})

	t.Run("đúng công thức và bỏ từ lặp trong câu tìm", func(t *testing.T) {
		hits := Rank(corpus("a b", "c d"), []string{"a", "a"})
		if len(hits) != 1 || math.Abs(hits[0].Score-math.Log(2)) > 1e-9 {
			t.Errorf("N=2, n=1, tf=1, dài bằng trung bình: điểm phải là ln 2 = 0.693, nhận %+v", hits)
		}
	})

	t.Run("bằng điểm thì id nhỏ trước, không khớp thì rỗng", func(t *testing.T) {
		docs := corpus("san a", "san b", "san c")
		if got := ids(Rank(docs, []string{"san"})); !slices.Equal(got, []int{1, 2, 3}) {
			t.Errorf("Muốn [1 2 3], nhận %v", got)
		}
		if got := Rank(docs, []string{"tennis"}); len(got) != 0 {
			t.Errorf("Không khớp phải rỗng, nhận %v", got)
		}
	})
}
