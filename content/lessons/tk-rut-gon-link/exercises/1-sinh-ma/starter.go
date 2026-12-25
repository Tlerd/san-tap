package exercise

import (
	"errors"
	"io"
)

const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"

var (
	ErrBadURL = errors.New("URL không hợp lệ")
	ErrTaken  = errors.New("mã đã có")
)

type Store interface {
	Insert(code, url string) error // trả ErrTaken khi mã đã tồn tại
}

func NewCode(r io.Reader, n int) (string, error) {
	// TODO
	return "", nil
}

func Create(store Store, r io.Reader, rawURL string) (string, error) {
	// TODO
	return "", nil
}
