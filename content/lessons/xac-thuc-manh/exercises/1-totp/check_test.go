package exercise

import (
	"testing"
	"time"
)

var secret = []byte("12345678901234567890") // bí mật mẫu của RFC 6238

func TestTOTP(t *testing.T) {
	t.Run("đúng vector thử của RFC 6238", func(t *testing.T) {
		for unix, want := range map[int64]string{59: "94287082", 1111111109: "07081804", 1234567890: "89005924"} {
			v := &Verifier{Secret: secret, Digits: 8}
			if !v.Verify(want, time.Unix(unix, 0)) {
				t.Errorf("lúc %d mã %s phải được nhận", unix, want)
			}
		}
	})

	at := time.Unix(1_800_000_000, 0)
	step := uint64(at.Unix() / 30)

	t.Run("lệch một bước được nhận, lệch hai bước thì không", func(t *testing.T) {
		for _, d := range []int{-1, 1} {
			v := &Verifier{Secret: secret, Digits: 6}
			if !v.Verify(Code(secret, step+uint64(d), 6), at) {
				t.Errorf("mã lệch %d bước phải được nhận", d)
			}
		}
		for _, d := range []int{-2, 2} {
			v := &Verifier{Secret: secret, Digits: 6}
			if v.Verify(Code(secret, step+uint64(d), 6), at) {
				t.Errorf("mã lệch %d bước phải bị từ chối", d)
			}
		}
	})

	t.Run("cùng một mã không dùng được lần hai", func(t *testing.T) {
		v := &Verifier{Secret: secret, Digits: 6}
		code := Code(secret, step, 6)
		if !v.Verify(code, at) {
			t.Fatal("lần đầu phải được")
		}
		if v.Verify(code, at.Add(5*time.Second)) {
			t.Error("lần hai trong cùng 30 giây vẫn được: kẻ nhìn trộm mã dùng lại được")
		}
	})

	t.Run("đã nhận bước mới thì không nhận bước cũ hơn", func(t *testing.T) {
		v := &Verifier{Secret: secret, Digits: 6}
		v.Verify(Code(secret, step, 6), at)
		if v.Verify(Code(secret, step-1, 6), at) {
			t.Error("mã của bước trước vẫn được sau khi đã dùng bước sau")
		}
		if !v.Verify(Code(secret, step+1, 6), at.Add(30*time.Second)) {
			t.Error("mã của bước kế tiếp phải được nhận")
		}
	})
}
