package exercise

import (
	"crypto/pbkdf2"
	"crypto/sha256"
	"encoding/base64"
	"strconv"
	"strings"
	"testing"
)

func mustHash(t *testing.T, iter int, password string) []string {
	t.Helper()
	s, err := Hasher{Iterations: iter}.Hash(password)
	if err != nil {
		t.Fatalf("Hash lỗi: %v", err)
	}
	parts := strings.Split(s, "$")
	if len(parts) != 4 || parts[0] != "pbkdf2-sha256" {
		t.Fatalf("Muốn dạng pbkdf2-sha256$vòng$salt$hash, nhận %q", s)
	}
	return parts
}

func TestPassword(t *testing.T) {
	t.Run("chuỗi lưu là PBKDF2 thật với salt 16 byte", func(t *testing.T) {
		p := mustHash(t, 1000, "caulong123")
		salt, err1 := base64.RawStdEncoding.DecodeString(p[2])
		hash, err2 := base64.RawStdEncoding.DecodeString(p[3])
		if err1 != nil || err2 != nil || len(salt) != 16 || p[1] != "1000" {
			t.Fatalf("Muốn 1000 vòng, salt 16 byte dạng base64.RawStdEncoding, nhận %v", p)
		}
		want, _ := pbkdf2.Key(sha256.New, "caulong123", salt, 1000, 32)
		if string(hash) != string(want) {
			t.Fatal("Hash không khớp PBKDF2-HMAC-SHA-256 của mật khẩu, salt và số vòng đã ghi")
		}
	})

	t.Run("cùng mật khẩu cho hai chuỗi khác nhau", func(t *testing.T) {
		a, b := mustHash(t, 1000, "caulong123"), mustHash(t, 1000, "caulong123")
		if a[2] == b[2] || a[3] == b[3] {
			t.Error("Hai lần băm giống nhau: salt phải ngẫu nhiên mỗi lần")
		}
	})

	t.Run("đúng mật khẩu thì qua, sai thì không", func(t *testing.T) {
		s := strings.Join(mustHash(t, 1234, "caulong123"), "$")
		if !Verify(s, "caulong123") {
			t.Error("Mật khẩu đúng phải qua. Verify phải dùng số vòng ghi trong chuỗi")
		}
		if Verify(s, "caulong124") || Verify(s, "") {
			t.Error("Mật khẩu sai không được qua")
		}
	})

	t.Run("chuỗi hỏng trả false và không panic", func(t *testing.T) {
		defer func() {
			if v := recover(); v != nil {
				t.Fatalf("Verify panic với chuỗi hỏng: %v", v)
			}
		}()
		for _, s := range []string{"", "abc", "pbkdf2-sha256$0$AA$AA", "pbkdf2-sha256$x$AA$AA", "pbkdf2-sha256$1000$!!$AA", "pbkdf2-sha256$1000$AAAA$"} {
			if Verify(s, "") {
				t.Errorf("Chuỗi hỏng %q không được qua", s)
			}
		}
	})

	t.Run("mức mặc định theo OWASP và băm lại hash yếu", func(t *testing.T) {
		if DefaultIterations < 600_000 {
			t.Fatalf("DefaultIterations = %d, OWASP khuyên 600000 cho PBKDF2-HMAC-SHA-256", DefaultIterations)
		}
		p := mustHash(t, 0, "x")
		if p[1] != strconv.Itoa(DefaultIterations) {
			t.Errorf("Iterations bằng 0 thì dùng mặc định, nhận %s vòng", p[1])
		}
		old := strings.Join(mustHash(t, 1000, "x"), "$")
		h := Hasher{Iterations: 2000}
		if !h.NeedsRehash(old) || !h.NeedsRehash("abc") {
			t.Error("Chuỗi ít vòng hơn hoặc không đọc được: NeedsRehash phải là true")
		}
		if h.NeedsRehash(strings.Join(mustHash(t, 2000, "x"), "$")) {
			t.Error("Chuỗi đủ số vòng: NeedsRehash phải là false")
		}
	})
}
