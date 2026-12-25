package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"os"
	"strconv"
	"strings"
	"testing"
	"time"
)

var (
	key  = []byte("khoa-thu-nghiem")
	body = []byte(`{"booking":41,"paid":200000}`)
	now  = time.Unix(1_800_000_000, 0)
)

func sign(k []byte, ts string, b []byte) string {
	m := hmac.New(sha256.New, k)
	m.Write([]byte(ts + "."))
	m.Write(b)
	return hex.EncodeToString(m.Sum(nil))
}

func at(d time.Duration) string { return strconv.FormatInt(now.Add(d).Unix(), 10) }

func TestVerify(t *testing.T) {
	ts := at(-time.Minute)

	t.Run("webhook thật được nhận", func(t *testing.T) {
		if err := Verify(key, body, ts, sign(key, ts, body), now); err != nil {
			t.Errorf("muốn nil, nhận %v", err)
		}
	})

	t.Run("hash trần của body không được nhận", func(t *testing.T) {
		sum := sha256.Sum256(body)
		if err := Verify(key, body, ts, hex.EncodeToString(sum[:]), now); !errors.Is(err, ErrBadSignature) {
			t.Errorf("SHA-256 không có khóa mà ai cũng tính được: muốn ErrBadSignature, nhận %v", err)
		}
	})

	t.Run("sửa body hoặc dùng khóa khác bị từ chối", func(t *testing.T) {
		changed := []byte(`{"booking":41,"paid":900000}`)
		if err := Verify(key, changed, ts, sign(key, ts, body), now); !errors.Is(err, ErrBadSignature) {
			t.Errorf("body đã bị sửa: muốn ErrBadSignature, nhận %v", err)
		}
		if err := Verify(key, body, ts, sign([]byte("khoa-khac"), ts, body), now); !errors.Is(err, ErrBadSignature) {
			t.Errorf("khóa khác: muốn ErrBadSignature, nhận %v", err)
		}
	})

	t.Run("đổi thời điểm của request cũ bị từ chối", func(t *testing.T) {
		old := at(-time.Hour)
		if err := Verify(key, body, ts, sign(key, old, body), now); !errors.Is(err, ErrBadSignature) {
			t.Errorf("chữ ký phải phủ cả thời điểm: muốn ErrBadSignature, nhận %v", err)
		}
	})

	t.Run("quá cũ và quá tương lai bị từ chối", func(t *testing.T) {
		for _, d := range []time.Duration{-time.Hour, -5*time.Minute - time.Second, 10 * time.Minute} {
			s := at(d)
			if err := Verify(key, body, s, sign(key, s, body), now); !errors.Is(err, ErrStale) {
				t.Errorf("lệch %v: muốn ErrStale, nhận %v", d, err)
			}
		}
		edge := at(-5 * time.Minute)
		if err := Verify(key, body, edge, sign(key, edge, body), now); err != nil {
			t.Errorf("lệch đúng 5 phút vẫn được nhận, nhận %v", err)
		}
	})

	t.Run("dữ liệu hỏng không gây panic", func(t *testing.T) {
		for _, c := range [][2]string{{"abc", sign(key, "abc", body)}, {ts, "zz"}, {ts, ""}} {
			if err := Verify(key, body, c[0], c[1], now); !errors.Is(err, ErrBadSignature) {
				t.Errorf("ts=%q sig=%q: muốn ErrBadSignature, nhận %v", c[0], c[1], err)
			}
		}
	})

	t.Run("so MAC trong thời gian không đổi", func(t *testing.T) {
		src, err := os.ReadFile("webhook.go")
		if err != nil {
			t.Fatal(err)
		}
		if !strings.Contains(string(src), "hmac.Equal(") && !strings.Contains(string(src), "ConstantTimeCompare(") {
			t.Error("Hãy so MAC bằng hmac.Equal hoặc subtle.ConstantTimeCompare, không dùng == hay bytes.Equal")
		}
	})
}
