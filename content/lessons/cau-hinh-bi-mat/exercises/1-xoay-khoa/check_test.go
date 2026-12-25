package exercise

import (
	"errors"
	"strings"
	"testing"
	"time"
)

var t0 = time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC)

func sign(t *testing.T, r *Ring, p string) string {
	t.Helper()
	tok, err := r.Sign(p)
	if err != nil {
		t.Fatalf("Sign phải được, nhận lỗi: %v", err)
	}
	return tok
}

func TestRing(t *testing.T) {
	t.Run("token cũ còn dùng được trong thời gian sống chung", func(t *testing.T) {
		r := New("k1", []byte("khoa-mot"))
		old := sign(t, r, "an")
		r.Rotate("k2", []byte("khoa-hai"), 24*time.Hour, t0)
		if p, err := r.Verify(old, t0.Add(23*time.Hour)); err != nil || p != "an" {
			t.Fatalf("23 giờ sau khi xoay (giữ 24 giờ), token cũ phải còn hợp lệ, nhận %q %v. Xoay khóa không được đá người đang đăng nhập.", p, err)
		}
	})
	t.Run("token mới được ký bằng khóa mới", func(t *testing.T) {
		r := New("k1", []byte("khoa-mot"))
		r.Rotate("k2", []byte("khoa-hai"), time.Hour, t0)
		tok := sign(t, r, "binh")
		if !strings.HasPrefix(tok, "k2.") {
			t.Fatalf("Sau Rotate, token phải bắt đầu bằng k2., nhận %q", tok)
		}
		if p, err := New("k2", []byte("khoa-hai")).Verify(tok, t0); err != nil || p != "binh" {
			t.Fatalf("Token mới phải kiểm được bằng khóa k2, nhận %q %v", p, err)
		}
	})
	t.Run("khóa cũ hết hạn đúng mốc", func(t *testing.T) {
		r := New("k1", []byte("khoa-mot"))
		old := sign(t, r, "an")
		r.Rotate("k2", []byte("khoa-hai"), 24*time.Hour, t0)
		if _, err := r.Verify(old, t0.Add(24*time.Hour)); !errors.Is(err, ErrBadToken) {
			t.Fatalf("Đúng 24 giờ sau, khóa cũ phải hết hiệu lực, nhận %v. Khóa cũ sống mãi thì xoay khóa vô nghĩa.", err)
		}
	})
	t.Run("xoay hai lần không làm khóa đầu sống thêm", func(t *testing.T) {
		r := New("k1", []byte("khoa-mot"))
		old := sign(t, r, "an")
		r.Rotate("k2", []byte("khoa-hai"), time.Hour, t0)
		r.Rotate("k3", []byte("khoa-ba"), 24*time.Hour, t0.Add(30*time.Minute))
		if _, err := r.Verify(old, t0.Add(2*time.Hour)); !errors.Is(err, ErrBadToken) {
			t.Fatalf("k1 chỉ được giữ tới 1 giờ sau lần xoay đầu, nhận %v. Mỗi lần xoay chỉ đặt hạn cho khóa đang ký.", err)
		}
	})
	t.Run("lộ khóa thì hủy ngay", func(t *testing.T) {
		r := New("k1", []byte("khoa-mot"))
		old := sign(t, r, "an")
		r.Rotate("k2", []byte("khoa-hai"), 24*time.Hour, t0)
		r.Revoke("k1")
		if _, err := r.Verify(old, t0); !errors.Is(err, ErrBadToken) {
			t.Fatalf("Sau Revoke, token ký bằng khóa đó phải bị từ chối ngay, nhận %v. Khóa lộ không có thời gian sống chung.", err)
		}
		r.Revoke("k2")
		if tok, err := r.Sign("an"); !errors.Is(err, ErrNoKey) {
			t.Fatalf("Hủy khóa đang ký thì Sign phải trả ErrNoKey, nhận %q %v", tok, err)
		}
	})
	t.Run("token sửa tay bị từ chối", func(t *testing.T) {
		r := New("k1", []byte("khoa-mot"))
		tok := sign(t, r, "khach")
		for _, bad := range []string{strings.Replace(tok, "khach", "chusan", 1), strings.Replace(tok, "k1.", "k9.", 1), "k1.khach", ""} {
			if _, err := r.Verify(bad, t0); !errors.Is(err, ErrBadToken) {
				t.Errorf("Verify(%q) phải trả ErrBadToken, nhận %v", bad, err)
			}
		}
	})
}
