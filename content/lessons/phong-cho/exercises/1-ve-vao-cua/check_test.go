package exercise

import (
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"
)

func TestTicket(t *testing.T) {
	secret := []byte("bi-mat-cua-server")
	now := time.Unix(1_800_000_000, 0)
	exp := now.Add(10 * time.Minute)
	token := Sign(secret, "tet", "an", exp)

	bad := func(t *testing.T, name string, err error) {
		t.Helper()
		if !errors.Is(err, ErrBadToken) {
			t.Errorf("%s: muốn ErrBadToken, nhận %v", name, err)
		}
	}

	t.Run("vé đúng được vào", func(t *testing.T) {
		if err := Verify(secret, token, "tet", "an", now); err != nil {
			t.Errorf("Vé vừa phát phải hợp lệ, nhận %v", err)
		}
	})

	t.Run("người khác hoặc sự kiện khác thì không", func(t *testing.T) {
		bad(t, "Bình dùng vé của An", Verify(secret, token, "tet", "binh", now))
		bad(t, "Dùng cho sự kiện khác", Verify(secret, token, "he", "an", now))
		bad(t, "Khóa bí mật khác", Verify([]byte("khac"), token, "tet", "an", now))
	})

	t.Run("hết hạn", func(t *testing.T) {
		if err := Verify(secret, token, "tet", "an", exp); !errors.Is(err, ErrExpired) {
			t.Errorf("Đúng lúc exp là đã hết hạn, muốn ErrExpired, nhận %v", err)
		}
	})

	t.Run("không tự viết hay sửa vé được", func(t *testing.T) {
		later := fmt.Sprint(exp.Unix() + 3600)
		forged := strings.ReplaceAll(token, fmt.Sprint(exp.Unix()), later)
		if forged != token {
			bad(t, "Sửa hạn trong vé", Verify(secret, forged, "tet", "an", now))
		}
		bad(t, "Vé tự viết kiểu chữ", Verify(secret, "tet|an|"+later, "tet", "an", now))
		bad(t, "Vé cụt", Verify(secret, token[:len(token)-2], "tet", "an", now))
		bad(t, "Vé rỗng", Verify(secret, "", "tet", "an", now))
		last := "0"
		if strings.HasSuffix(token, "0") {
			last = "1"
		}
		bad(t, "Đổi ký tự cuối", Verify(secret, token[:len(token)-1]+last, "tet", "an", now))
	})

	t.Run("hai bộ trường khác nhau không dùng chung vé", func(t *testing.T) {
		tk := Sign(secret, "a|b", "c", exp)
		if err := Verify(secret, tk, "a|b", "c", now); err != nil {
			t.Fatalf("Vé của (a|b, c) phải hợp lệ, nhận %v", err)
		}
		bad(t, "Vé của (a|b, c) đem dùng cho (a, b|c)", Verify(secret, tk, "a", "b|c", now))
	})
}
