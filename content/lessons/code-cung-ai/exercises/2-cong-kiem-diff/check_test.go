package exercise

import (
	"slices"
	"testing"
)

func want(t *testing.T, got []string, exp ...string) {
	t.Helper()
	if !slices.Equal(got, exp) {
		t.Errorf("muốn %q, nhận %q", exp, got)
	}
}

func TestCheck(t *testing.T) {
	allowed := []string{"refund/", "main.go"}
	t.Run("thay đổi sạch thì không cảnh báo", func(t *testing.T) {
		want(t, Check([]Change{{"refund/a.go", []string{"x := 1"}, nil}, {"main.go", nil, []string{"y"}}, {"refund/a_test.go", []string{"func TestA"}, nil}}, allowed, 3))
	})
	t.Run("ngoài phạm vi", func(t *testing.T) {
		got := Check([]Change{{"auth/login.go", nil, nil}, {"main.go.bak", nil, nil}, {"refunds/x.go", nil, nil}}, allowed, 10)
		want(t, got, "scope auth/login.go", "scope main.go.bak", "scope refunds/x.go")
	})
	t.Run("test bị làm yếu", func(t *testing.T) {
		got := Check([]Change{
			{"refund/a_test.go", nil, []string{"want := 0"}},
			{"refund/b_test.go", []string{"t.Skip()", "t.Skip()"}, nil},
			{"refund/c.go", []string{"t.Skip()"}, []string{"old"}},
		}, allowed, 10)
		want(t, got, "test refund/a_test.go", "test refund/b_test.go")
	})
	t.Run("bí mật chỉ tính ở dòng thêm, mỗi file một lần", func(t *testing.T) {
		got := Check([]Change{
			{"refund/db.go", []string{`dsn := "host=x PASSWORD=abc"`, `u := "?token=1"`}, nil},
			{"refund/old.go", nil, []string{"password=cu"}},
			{"refund/key.go", []string{"-----BEGIN PRIVATE KEY-----"}, nil},
		}, allowed, 10)
		want(t, got, "secret refund/db.go", "secret refund/key.go")
	})
	t.Run("quá lớn tính cả dòng bớt", func(t *testing.T) {
		c := []Change{{"main.go", []string{"a", "b"}, []string{"c"}}}
		want(t, Check(c, allowed, 3))
		want(t, Check(c, allowed, 2), "size")
	})
	t.Run("một file có thể nhận nhiều cảnh báo và kết quả được sắp", func(t *testing.T) {
		got := Check([]Change{{"x_test.go", []string{"token=1"}, []string{"a"}}}, allowed, 1)
		want(t, got, "scope x_test.go", "secret x_test.go", "size", "test x_test.go")
	})
}
