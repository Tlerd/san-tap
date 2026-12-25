package exercise

import (
	"errors"
	"testing"
	"time"
)

type clock struct{ t time.Time }

func (c *clock) now() time.Time      { return c.t }
func (c *clock) add(d time.Duration) { c.t = c.t.Add(d) }

func setup() (*Auth, *clock) {
	c := &clock{time.Date(2027, 3, 1, 8, 0, 0, 0, time.UTC)}
	a := NewAuth(func(phone, pw string) (int, bool) {
		return 7, phone == "0900000001" && pw == "dung"
	}, c.now)
	return a, c
}

func wrong(a *Auth, phone string, n int) {
	for range n {
		a.Login(phone, "sai")
	}
}

const phone = "0900000001"

func TestAuth(t *testing.T) {
	t.Run("token dài, không lặp, không lưu nguyên", func(t *testing.T) {
		a, _ := setup()
		seen := map[string]bool{}
		for range 20 {
			token, err := a.Login(phone, "dung")
			if err != nil || len(token) < 26 || seen[token[:10]] {
				t.Fatalf("Muốn token ngẫu nhiên từ 26 ký tự, nhận %q, %v", token, err)
			}
			seen[token[:10]] = true
			if _, raw := a.sessions[token]; raw {
				t.Fatalf("Map sessions đang lưu token nguyên")
			}
			if user, ok := a.User(token); !ok || user != 7 {
				t.Fatalf("Token mới phải dùng được, nhận %d %v", user, ok)
			}
		}
	})

	t.Run("hết hạn sau 12 giờ, đăng xuất là hết", func(t *testing.T) {
		a, c := setup()
		first, _ := a.Login(phone, "dung")
		second, _ := a.Login(phone, "dung")
		a.Logout(first)
		if _, ok := a.User(first); ok {
			t.Errorf("Đã đăng xuất mà token vẫn dùng được")
		}
		c.add(12*time.Hour - time.Second)
		if _, ok := a.User(second); !ok {
			t.Errorf("Phiên khác phải còn hạn tới đúng 12 giờ")
		}
		c.add(time.Second)
		if _, ok := a.User(second); ok {
			t.Errorf("Đủ 12 giờ phải hết hạn")
		}
	})

	t.Run("5 lần sai thì khóa, kể cả mật khẩu đúng", func(t *testing.T) {
		a, _ := setup()
		wrong(a, phone, 4)
		if _, err := a.Login(phone, "sai"); !errors.Is(err, ErrBadLogin) {
			t.Errorf("Lần sai thứ 5 vẫn báo sai mật khẩu, nhận %v", err)
		}
		if _, err := a.Login(phone, "dung"); !errors.Is(err, ErrLocked) {
			t.Errorf("Muốn ErrLocked, nhận %v", err)
		}
		if _, err := a.Login("0900000002", "sai"); !errors.Is(err, ErrBadLogin) {
			t.Errorf("Số khác không bị khóa theo, nhận %v", err)
		}
	})

	t.Run("cửa sổ 15 phút trượt và lần bị khóa không kéo dài", func(t *testing.T) {
		a, c := setup()
		wrong(a, phone, 5)
		c.add(14 * time.Minute)
		wrong(a, phone, 10)
		c.add(time.Minute)
		if _, err := a.Login(phone, "dung"); err != nil {
			t.Errorf("Sau 15 phút kể từ các lần sai phải vào được, nhận %v", err)
		}
	})

	t.Run("đăng nhập đúng xóa bộ đếm", func(t *testing.T) {
		a, _ := setup()
		wrong(a, phone, 4)
		a.Login(phone, "dung")
		wrong(a, phone, 4)
		if _, err := a.Login(phone, "dung"); err != nil {
			t.Errorf("Bộ đếm phải về 0 sau khi đăng nhập đúng, nhận %v", err)
		}
	})
}
