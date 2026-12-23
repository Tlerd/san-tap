package exercise

import "errors"

var ErrTemporary = errors.New("lỗi tạm thời")

type SendFunc func(phone, code string) error

func WithRetry(next SendFunc, attempts int) SendFunc {
	return func(phone, code string) error {
		var err error
		for range attempts {
			err = next(phone, code)
			if !errors.Is(err, ErrTemporary) {
				break
			}
		}
		return err
	}
}

func WithLog(next SendFunc, log func(line string)) SendFunc {
	return func(phone, code string) error {
		err := next(phone, code)
		result := "ok"
		if err != nil {
			result = err.Error()
		}
		log("otp " + phone[:3] + "****" + phone[7:] + " " + result)
		return err
	}
}

func Build(base SendFunc, log func(line string)) SendFunc {
	return WithRetry(WithLog(base, log), 3)
}
