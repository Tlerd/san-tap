package exercise

import (
	"slices"
	"testing"
)

var parent = map[string]string{
	"handler": "api", "booking": "api", "repo": "api",
	"screen": "app", "postgres": "db", "esms": "sms",
}

func check(t *testing.T, got []string, want ...string) {
	t.Helper()
	if !slices.Equal(got, want) {
		t.Errorf("Muốn %v, nhận %v", want, got)
	}
}

var model = []Rel{{"app", "api", "gọi API, HTTPS"}, {"api", "db", "đọc và ghi đơn, SQL"}}

func TestDrift(t *testing.T) {
	t.Run("lời gọi trong cùng container không phải mũi tên", func(t *testing.T) {
		check(t, Drift(parent, model, []Call{{"screen", "handler"}, {"handler", "booking"}, {"booking", "repo"}, {"repo", "postgres"}}))
	})

	t.Run("mũi tên chưa vẽ chỉ báo một lần", func(t *testing.T) {
		check(t, Drift(parent, model, []Call{{"screen", "handler"}, {"repo", "postgres"}, {"booking", "esms"}, {"handler", "esms"}}), "undeclared:api>sms")
	})

	t.Run("chiều ngược là mũi tên khác, mũi tên bỏ hoang bị nêu", func(t *testing.T) {
		check(t, Drift(parent, model, []Call{{"handler", "screen"}, {"repo", "postgres"}}), "stale:app>api", "undeclared:api>app")
	})

	t.Run("component lạ được báo, không thành container rỗng", func(t *testing.T) {
		check(t, Drift(parent, model, []Call{{"screen", "handler"}, {"repo", "postgres"}, {"booking", "redis"}}), "unmapped:redis")
	})

	t.Run("mũi tên không nói gì", func(t *testing.T) {
		check(t, Drift(parent, []Rel{{"app", "api", "dùng"}, {"api", "db", ""}}, []Call{{"screen", "handler"}, {"repo", "postgres"}}), "unlabeled:api>db", "unlabeled:app>api")
	})
}
