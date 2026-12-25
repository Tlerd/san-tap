package exercise

import (
	"slices"
	"testing"
)

func leaf(n string, ms int) Step { return Step{Name: n, Kind: Leaf, Ms: ms} }
func seq(k ...Step) Step         { return Step{Kind: Seq, Kids: k} }
func par(k ...Step) Step         { return Step{Kind: Par, Kids: k} }

func page(weather, slots int) Step {
	return seq(leaf("lb", 20), par(leaf("slots", slots), leaf("weather", weather)), leaf("render", 30))
}

func TestCritical(t *testing.T) {
	t.Run("các bước nối tiếp thì cộng", func(t *testing.T) {
		ms, p := Critical(seq(leaf("lb", 20), leaf("db", 150)))
		if ms != 170 || !slices.Equal(p, []string{"lb", "db"}) {
			t.Errorf("Muốn 170 và [lb db], nhận %d và %v", ms, p)
		}
	})

	t.Run("gọi song song lấy nhánh lâu nhất, không cộng", func(t *testing.T) {
		ms, p := Critical(page(90, 150))
		if ms != 200 || !slices.Equal(p, []string{"lb", "slots", "render"}) {
			t.Errorf("Muốn 20+150+30 = 200 và [lb slots render], nhận %d và %v. Nhánh weather không nằm trên đường găng", ms, p)
		}
	})

	t.Run("đường găng đổi khi nhánh khác chậm hơn", func(t *testing.T) {
		ms, p := Critical(page(400, 150))
		if ms != 450 || !slices.Equal(p, []string{"lb", "weather", "render"}) {
			t.Errorf("Muốn 450 và [lb weather render], nhận %d và %v", ms, p)
		}
	})

	t.Run("nhánh song song lồng chuỗi nối tiếp, hòa thì lấy nhánh trước", func(t *testing.T) {
		tree := par(seq(leaf("a", 40), leaf("b", 60)), leaf("c", 100))
		ms, p := Critical(tree)
		if ms != 100 || !slices.Equal(p, []string{"a", "b"}) {
			t.Errorf("Muốn 100 và [a b], nhận %d và %v", ms, p)
		}
	})

	t.Run("chỉ báo khi vượt ngân sách", func(t *testing.T) {
		if got := Over(page(90, 150), 200); got != nil {
			t.Errorf("Bằng đúng ngân sách vẫn đạt, muốn nil, nhận %v", got)
		}
		if got := Over(page(90, 150), 199); !slices.Equal(got, []string{"lb", "slots", "render"}) {
			t.Errorf("Muốn [lb slots render], nhận %v", got)
		}
	})
}
