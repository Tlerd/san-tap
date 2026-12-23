package exercise

import "errors"

type Booking struct {
	Phone  string
	Hour   int
	Status string
	OptOut bool
}

type Sender interface {
	Send(phone, msg string) error
}

// Logged ghi lại từng lần gửi.
type Logged struct {
	next  Sender
	lines []string
}

func NewLogged(next Sender) *Logged { return &Logged{next: next} }

func (l *Logged) Send(phone, msg string) error {
	err := l.next.Send(phone, msg)
	result := " ok"
	if err != nil {
		result = " lỗi"
	}
	l.lines = append(l.lines, phone+result)
	return err
}

func (l *Logged) Lines() []string { return l.lines }

// Remind giữ trình tự cố định: lấy đơn, lọc, soạn, gửi.
func Remind(fetch func() ([]Booking, error), compose func(Booking) string, sender Sender) (int, error) {
	bookings, err := fetch()
	if err != nil {
		return 0, err
	}
	sent := 0
	var errs []error
	for _, b := range bookings {
		if b.Status != "CONFIRMED" || b.OptOut {
			continue
		}
		if err := sender.Send(b.Phone, compose(b)); err != nil {
			errs = append(errs, err)
			continue
		}
		sent++
	}
	return sent, errors.Join(errs...)
}
