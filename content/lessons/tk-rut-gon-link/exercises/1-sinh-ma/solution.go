package exercise

import (
	"errors"
	"io"
	"net/url"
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
	code := make([]byte, 0, n)
	var b [1]byte
	for len(code) < n {
		if _, err := io.ReadFull(r, b[:]); err != nil {
			return "", err
		}
		if b[0] < 248 {
			code = append(code, alphabet[b[0]%62])
		}
	}
	return string(code), nil
}

func Create(store Store, r io.Reader, rawURL string) (string, error) {
	u, err := url.Parse(rawURL)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return "", ErrBadURL
	}
	for range 5 {
		code, err := NewCode(r, 7)
		if err != nil {
			return "", err
		}
		switch err = store.Insert(code, rawURL); {
		case errors.Is(err, ErrTaken):
			continue
		case err != nil:
			return "", err
		}
		return code, nil
	}
	return "", ErrTaken
}
