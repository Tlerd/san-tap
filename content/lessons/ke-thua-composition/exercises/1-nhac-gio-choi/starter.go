package exercise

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
	Sender // đang nhúng: Send được đẩy lên nguyên xi
	lines  []string
}

func NewLogged(next Sender) *Logged { return &Logged{Sender: next} }

func (l *Logged) Lines() []string { return l.lines }

// Remind giữ trình tự cố định: lấy đơn, lọc, soạn, gửi.
func Remind(fetch func() ([]Booking, error), compose func(Booking) string, sender Sender) (int, error) {
	// TODO
	return 0, nil
}
