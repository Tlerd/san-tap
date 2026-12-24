package exercise

import "errors"

var (
	ErrNoKey     = errors.New("chưa có khóa")
	ErrForgotten = errors.New("khóa đã hủy")
)

type KeyStore interface {
	Get(userID string) ([]byte, error)
	Put(userID string, key []byte) error
}

type Event struct {
	UserID string
	Sealed []byte
}

func Seal(ks KeyStore, userID, phone string) ([]byte, error) {
	return []byte(phone), nil
}

func Rebuild(ks KeyStore, events []Event) (map[string]string, error) {
	out := map[string]string{}
	for _, e := range events {
		if _, err := ks.Get(e.UserID); err != nil {
			continue
		}
		out[e.UserID] = string(e.Sealed)
	}
	return out, nil
}
