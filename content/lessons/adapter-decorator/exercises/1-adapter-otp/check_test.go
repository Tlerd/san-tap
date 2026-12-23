package exercise

import (
	"errors"
	"strings"
	"testing"
)

type fakeAPI struct {
	status int
	err    error
	got    []VendorRequest
}

func (f *fakeAPI) Push(r VendorRequest) (VendorResponse, error) {
	f.got = append(f.got, r)
	return VendorResponse{Status: f.status}, f.err
}

func send(f *fakeAPI, phone string) error {
	var s OtpSender = Adapter{API: f}
	return s.Send(phone, "482913")
}

func TestAdapter(t *testing.T) {
	t.Run("đổi số sang dạng 84 và soạn đúng tin", func(t *testing.T) {
		f := &fakeAPI{}
		if err := send(f, "0901234567"); err != nil {
			t.Fatalf("Status 0 phải thành công, nhận %v", err)
		}
		want := VendorRequest{Msisdn: "84901234567", Text: "Ma OTP cua ban la 482913"}
		if len(f.got) != 1 || f.got[0] != want {
			t.Errorf("Muốn gửi đúng %+v, nhận %+v", want, f.got)
		}
	})

	t.Run("bị từ chối dù err là nil", func(t *testing.T) {
		if err := send(&fakeAPI{status: 3}, "0901234567"); !errors.Is(err, ErrBadPhone) {
			t.Errorf("Status 3: muốn ErrBadPhone, nhận %v", err)
		}
		if err := send(&fakeAPI{status: 7}, "0901234567"); !errors.Is(err, ErrTemporary) {
			t.Errorf("Status 7: muốn ErrTemporary, nhận %v", err)
		}
	})

	t.Run("mã lạ là lỗi và còn giữ mã gốc", func(t *testing.T) {
		err := send(&fakeAPI{status: 91}, "0901234567")
		if err == nil || errors.Is(err, ErrTemporary) || errors.Is(err, ErrBadPhone) || !strings.Contains(err.Error(), "91") {
			t.Errorf("Status 91: muốn một lỗi riêng có chứa 91, nhận %v", err)
		}
	})

	t.Run("lỗi mạng là lỗi tạm thời", func(t *testing.T) {
		if err := send(&fakeAPI{err: errors.New("timeout")}, "0901234567"); !errors.Is(err, ErrTemporary) {
			t.Errorf("Lỗi truyền tải: muốn ErrTemporary, nhận %v", err)
		}
	})

	t.Run("số sai thì không gọi nhà cung cấp", func(t *testing.T) {
		for _, phone := range []string{"901234567", "1901234567", "090", ""} {
			f := &fakeAPI{}
			if err := send(f, phone); !errors.Is(err, ErrBadPhone) || len(f.got) != 0 {
				t.Errorf("Số %q: muốn ErrBadPhone và 0 lần gọi, nhận %v và %d lần", phone, err, len(f.got))
			}
		}
	})
}
