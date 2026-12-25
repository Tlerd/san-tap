package exercise

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"testing"
)

var (
	m1    = bytes.Repeat([]byte{1}, 32)
	m2    = bytes.Repeat([]byte{2}, 32)
	plain = []byte("CCCD vi du 012345678901")
)

func mustEnvelope(t *testing.T, id string) Envelope {
	t.Helper()
	env, err := Seal(m1, id, plain)
	if err != nil {
		t.Fatalf("Seal lỗi: %v", err)
	}
	return env
}

func TestEnvelope(t *testing.T) {
	t.Run("mở lại đúng nội dung và database không chứa chữ rõ", func(t *testing.T) {
		env := mustEnvelope(t, "booking-1")
		if bytes.Contains(env.Data, plain) || len(env.WrappedKey) == 0 {
			t.Fatal("Data phải là bản mã và WrappedKey không được rỗng")
		}
		got, err := Open(m1, "booking-1", env)
		if err != nil || !bytes.Equal(got, plain) {
			t.Fatalf("Open muốn lại nội dung gốc, nhận %q, lỗi %v", got, err)
		}
	})

	t.Run("mã hóa hai lần ra hai bản khác nhau", func(t *testing.T) {
		a, b := mustEnvelope(t, "booking-1"), mustEnvelope(t, "booking-1")
		if bytes.Equal(a.Data, b.Data) {
			t.Error("Cùng nội dung ra cùng bản mã: nonce hoặc data key đang cố định")
		}
	})

	t.Run("master key không mã hóa dữ liệu trực tiếp", func(t *testing.T) {
		env := mustEnvelope(t, "booking-1")
		block, _ := aes.NewCipher(m1)
		g, _ := cipher.NewGCMWithRandomNonce(block)
		if _, err := g.Open(nil, nil, env.Data, []byte("booking-1")); err == nil {
			t.Error("Data mở được bằng master key: hãy dùng data key riêng cho dữ liệu")
		}
	})

	t.Run("bản bị sửa hoặc gắn sang bản ghi khác không mở được", func(t *testing.T) {
		env := mustEnvelope(t, "booking-1")
		if _, err := Open(m1, "booking-2", env); err == nil {
			t.Error("Mở được với recordID khác: hãy đưa recordID vào AAD")
		}
		bad := Envelope{WrappedKey: env.WrappedKey, Data: bytes.Clone(env.Data)}
		if len(bad.Data) > 0 {
			bad.Data[len(bad.Data)-1] ^= 1
		}
		if _, err := Open(m1, "booking-1", bad); err == nil {
			t.Error("Sửa một bit mà vẫn mở được: cần chế độ có xác thực (AEAD)")
		}
	})

	t.Run("xoay master key chỉ gói lại data key", func(t *testing.T) {
		env := mustEnvelope(t, "booking-1")
		next, err := Rewrap(m1, m2, "booking-1", env)
		if err != nil {
			t.Fatalf("Rewrap lỗi: %v", err)
		}
		if !bytes.Equal(next.Data, env.Data) {
			t.Error("Rewrap không được mã hóa lại Data")
		}
		if got, err := Open(m2, "booking-1", next); err != nil || !bytes.Equal(got, plain) {
			t.Errorf("Khóa mới phải mở được, lỗi %v", err)
		}
		if _, err := Open(m1, "booking-1", next); err == nil {
			t.Error("Khóa cũ vẫn mở được bản đã gói lại")
		}
	})
}
