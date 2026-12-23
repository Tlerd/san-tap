package exercise

import (
	"errors"
	"slices"
)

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

// shelve treo key trước, rồi mới ghi DLQ. Gọi lại nhiều lần vẫn đúng.
func (c *Consumer) shelve(m Message) error {
	if err := c.Parked.Park(m.Key); err != nil {
		return err
	}
	list, err := c.DLQ.List(m.Key)
	if err != nil {
		return err
	}
	if slices.ContainsFunc(list, func(x Message) bool { return x.ID == m.ID }) {
		return nil
	}
	return c.DLQ.Add(m)
}

func (c *Consumer) Handle(m Message) error {
	parked, err := c.Parked.IsParked(m.Key)
	if err != nil {
		return err
	}
	if parked {
		return c.shelve(m)
	}
	for range c.MaxAttempts {
		err = c.Apply(m)
		if err == nil {
			return nil
		}
		if !errors.Is(err, ErrTransient) {
			break
		}
	}
	return c.shelve(m)
}

func (c *Consumer) Redrive(key string) error {
	for {
		list, err := c.DLQ.List(key)
		if err != nil {
			return err
		}
		if len(list) == 0 {
			return c.Parked.Unpark(key)
		}
		for _, m := range list {
			if err := c.Apply(m); err != nil {
				return err
			}
			if err := c.DLQ.Remove(m.ID); err != nil {
				return err
			}
		}
	}
}
