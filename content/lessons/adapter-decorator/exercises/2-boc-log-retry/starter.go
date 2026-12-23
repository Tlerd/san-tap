package exercise

import "errors"

var ErrTemporary = errors.New("lỗi tạm thời")

type SendFunc func(phone, code string) error

func WithRetry(next SendFunc, attempts int) SendFunc {
	return next
}

func WithLog(next SendFunc, log func(line string)) SendFunc {
	return next
}

func Build(base SendFunc, log func(line string)) SendFunc {
	return base
}
