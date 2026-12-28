package exercise

import (
	"fmt"
	"testing"
)

// Lịch sử: 2026-03-01 đổi "san" thành "court". 2026-09-01 đổi court từ số thành "Sân N".
func newGateway() *Gateway {
	return &Gateway{Latest: "2026-09-01", Changes: []Change{
		{"2026-03-01", func(m map[string]any) {
			m["san"] = m["court"]
			delete(m, "court")
		}},
		{"2026-09-01", func(m map[string]any) {
			var n int
			fmt.Sscanf(fmt.Sprint(m["court"]), "Sân %d", &n)
			m["court"] = n
		}},
	}}
}

func latest() map[string]any { return map[string]any{"court": "Sân 3"} }

func want(t *testing.T, got map[string]any, expected string) {
	t.Helper()
	if fmt.Sprint(got) != expected {
		t.Errorf("Muốn %s, nhận %v", expected, got)
	}
}

func TestRender(t *testing.T) {
	t.Run("đối tác cũ nhất đi qua cả hai hàm, mới trước cũ sau", func(t *testing.T) {
		want(t, newGateway().Render("a", "2026-01-01", latest()), "map[san:3]")
	})
	t.Run("ghim đúng ngày thay đổi thì đã biết thay đổi đó", func(t *testing.T) {
		want(t, newGateway().Render("a", "2026-03-01", latest()), "map[court:3]")
	})
	t.Run("tài khoản mới được ghim vào bản mới nhất và giữ nguyên", func(t *testing.T) {
		g := newGateway()
		want(t, g.Render("a", "", latest()), "map[court:Sân 3]")
		g.Latest = "2026-12-01"
		g.Changes = append(g.Changes, Change{"2026-12-01", func(m map[string]any) { m["court"] = "Sân 3" }})
		want(t, g.Render("a", "", map[string]any{"court": "S3"}), "map[court:Sân 3]")
	})
	t.Run("header chỉ đổi cho một request, không đổi ghim", func(t *testing.T) {
		g := newGateway()
		g.Render("a", "", latest())
		want(t, g.Render("a", "2026-01-01", latest()), "map[san:3]")
		want(t, g.Render("a", "", latest()), "map[court:Sân 3]")
		g.Render("b", "2026-01-01", latest())
		want(t, g.Render("b", "", latest()), "map[court:Sân 3]")
	})
	t.Run("không sửa dữ liệu gốc", func(t *testing.T) {
		data := latest()
		newGateway().Render("a", "2026-01-01", data)
		want(t, data, "map[court:Sân 3]")
	})
	t.Run("danh sách thay đổi khai báo lộn xộn vẫn đúng và không bị đảo", func(t *testing.T) {
		g := newGateway()
		g.Changes[0], g.Changes[1] = g.Changes[1], g.Changes[0]
		want(t, g.Render("a", "2026-01-01", latest()), "map[san:3]")
		if g.Changes[0].Version != "2026-09-01" {
			t.Error("Render không được đổi thứ tự g.Changes")
		}
	})
}
