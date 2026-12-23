package exercise

import (
	"errors"
	"fmt"
	"slices"
	"testing"
)

var errDown = errors.New("nhà mạng lỗi")

type fake struct {
	got  []string
	fail map[string]bool
}

func (f *fake) Send(phone, msg string) error {
	f.got = append(f.got, phone+"|"+msg)
	if f.fail[phone] {
		return errDown
	}
	return nil
}

func data() ([]Booking, error) {
	return []Booking{
		{Phone: "01", Hour: 18, Status: "CONFIRMED"},
		{Phone: "02", Hour: 19, Status: "CANCELLED"},
		{Phone: "03", Hour: 20, Status: "CONFIRMED", OptOut: true},
		{Phone: "04", Hour: 21, Status: "CONFIRMED"},
		{Phone: "05", Hour: 22, Status: "PENDING"},
	}, nil
}

func text(b Booking) string { return fmt.Sprintf("%dh", b.Hour) }

func TestRemind(t *testing.T) {
	t.Run("chỉ nhắc đơn đã xác nhận của khách không tắt tin", func(t *testing.T) {
		f := &fake{}
		n, err := Remind(data, text, f)
		if err != nil || n != 2 || !slices.Equal(f.got, []string{"01|18h", "04|21h"}) {
			t.Errorf("Muốn gửi 2 tin [01|18h 04|21h], nhận n=%d, lỗi=%v, tin %v", n, err, f.got)
		}
	})
	t.Run("nguồn đơn lỗi thì trả đúng lỗi đó", func(t *testing.T) {
		broken := errors.New("mất database")
		f := &fake{}
		n, err := Remind(func() ([]Booking, error) { return nil, broken }, text, f)
		if n != 0 || !errors.Is(err, broken) || len(f.got) != 0 {
			t.Errorf("Muốn 0 và lỗi mất database, nhận %d, %v", n, err)
		}
	})
	t.Run("một người lỗi không chặn người sau", func(t *testing.T) {
		f := &fake{fail: map[string]bool{"01": true}}
		n, err := Remind(data, text, f)
		if n != 1 || len(f.got) != 2 {
			t.Errorf("Muốn thử 2 người và gửi được 1, nhận n=%d, đã thử %v", n, f.got)
		}
		if !errors.Is(err, errDown) {
			t.Errorf("Muốn lỗi còn nhận ra được bằng errors.Is, nhận %v", err)
		}
	})
	t.Run("Logged chuyển tin cho bộ gửi bên trong và ghi kết quả", func(t *testing.T) {
		f := &fake{fail: map[string]bool{"04": true}}
		l := NewLogged(f)
		n, err := Remind(data, text, l)
		if len(f.got) != 2 || n != 1 {
			t.Errorf("Bộ gửi thật muốn nhận 2 tin, nhận %v (n=%d)", f.got, n)
		}
		if !errors.Is(err, errDown) {
			t.Errorf("Logged phải trả nguyên lỗi, nhận %v", err)
		}
		if want := []string{"01 ok", "04 lỗi"}; !slices.Equal(l.Lines(), want) {
			t.Errorf("Lines muốn %v, nhận %v. Method nhúng được đẩy lên thì không đi qua Logged", want, l.Lines())
		}
	})
}
