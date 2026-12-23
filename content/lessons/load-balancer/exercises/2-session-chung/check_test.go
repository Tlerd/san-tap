package exercise

import (
	"testing"
	"time"
)

type mem map[string]Session

func (m mem) Put(t string, s Session)       { m[t] = s }
func (m mem) Get(t string) (Session, bool) { s, ok := m[t]; return s, ok }
func (m mem) Delete(t string)              { delete(m, t) }

func TestSession(t *testing.T) {
	start := time.Date(2026, 1, 4, 20, 0, 0, 0, time.UTC)
	setup := func() (*App, *App, *time.Time) {
		now := start
		clock := func() time.Time { return now }
		store := mem{}
		return NewApp(store, clock), NewApp(store, clock), &now
	}

	t.Run("đăng nhập ở bản 1, bản 2 vẫn nhận ra", func(t *testing.T) {
		a, b, _ := setup()
		token := a.Login("an")
		if u, ok := b.Who(token); !ok || u != "an" {
			t.Fatalf("Bản 2 phải nhận ra An, nhận %q, %v. Session đang nằm trong bộ nhớ của bản 1", u, ok)
		}
	})
	t.Run("hai bản không tạo token trùng nhau", func(t *testing.T) {
		a, b, _ := setup()
		t1 := a.Login("an")
		t2 := b.Login("binh")
		if t1 == t2 {
			t.Fatalf("Hai bản tạo cùng token %q. Bộ đếm riêng của mỗi bản không đủ", t1)
		}
		if u, _ := a.Who(t1); u != "an" {
			t.Fatalf("Token của An phải vẫn là An, nhận %q", u)
		}
	})
	t.Run("đăng xuất ở bản 2 có hiệu lực ở bản 1", func(t *testing.T) {
		a, b, _ := setup()
		token := a.Login("an")
		a.Who(token) // cho bản 1 cơ hội nhớ tạm
		b.Logout(token)
		if _, ok := a.Who(token); ok {
			t.Fatal("Đã đăng xuất ở bản 2 mà bản 1 vẫn cho vào. Đừng cache session trong App")
		}
	})
	t.Run("hết hạn đúng lúc", func(t *testing.T) {
		a, b, now := setup()
		token := a.Login("an")
		*now = start.Add(TTL - time.Second)
		if _, ok := b.Who(token); !ok {
			t.Fatal("Trước hạn 1 giây token vẫn phải dùng được")
		}
		*now = start.Add(TTL)
		if _, ok := b.Who(token); ok {
			t.Fatal("Đúng thời điểm hết hạn thì token không còn dùng được")
		}
	})
	t.Run("token lạ bị từ chối", func(t *testing.T) {
		a, _, _ := setup()
		if _, ok := a.Who("khong-co"); ok {
			t.Fatal("Token chưa từng cấp phải bị từ chối")
		}
	})
}
