package exercise

type Sender interface {
	Send(phone, text string) error
}

type SMSSender struct{ Key string }

func (*SMSSender) Send(phone, text string) error { return nil }

type LogSender struct{}

func (*LogSender) Send(phone, text string) error { return nil }

type Reminder struct {
	sender Sender
	lead   int
	sound  bool
}

func (r *Reminder) Lead() int   { return r.lead }
func (r *Reminder) Sound() bool { return r.sound }

type Option func(*Reminder)

func WithLead(minutes int) Option { return func(r *Reminder) { r.lead = minutes } }

func Silent() Option { return func(r *Reminder) { r.sound = false } }

// Bản cũ: một giá trị mặc định dùng chung, không kiểm tra gì.
var defaults = Reminder{lead: 120}

func NewReminder(sender Sender, opts ...Option) (*Reminder, error) {
	r := &defaults
	r.sender = sender
	for _, o := range opts {
		o(r)
	}
	return r, nil
}

func NewSender(env, key string) (Sender, error) {
	if env == "test" || env == "dev" {
		return &LogSender{}, nil
	}
	return &SMSSender{Key: key}, nil
}
