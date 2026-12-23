package exercise

import "errors"

var ErrTransient = errors.New("lỗi tạm thời")

type Message struct {
	ID, Key, Body string
}

// DLQ: List trả các tin của một key theo thứ tự đã Add. Add không tự loại trùng.
type DLQ interface {
	Add(m Message) error
	List(key string) ([]Message, error)
	Remove(id string) error
}

type Parked interface {
	Park(key string) error
	IsParked(key string) (bool, error)
	Unpark(key string) error
}

type Consumer struct {
	DLQ         DLQ
	Parked      Parked
	Apply       func(Message) error
	MaxAttempts int
}

// Bản này thử lại tại chỗ rồi bỏ cuộc: tin độc chặn cả partition.
func (c *Consumer) Handle(m Message) error {
	return c.Apply(m)
}

func (c *Consumer) Redrive(key string) error {
	return nil
}
