package exercise

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"errors"
	"fmt"
)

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

func newGCM(key []byte) (cipher.AEAD, error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCM(block)
}

func Seal(ks KeyStore, userID, phone string) ([]byte, error) {
	key, err := ks.Get(userID)
	if errors.Is(err, ErrNoKey) {
		key = make([]byte, 32)
		if _, err = rand.Read(key); err == nil {
			err = ks.Put(userID, key)
		}
	}
	if err != nil {
		return nil, err
	}
	gcm, err := newGCM(key)
	if err != nil {
		return nil, err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return nil, err
	}
	return gcm.Seal(nonce, nonce, []byte(phone), nil), nil
}

func open(key, sealed []byte) (string, error) {
	gcm, err := newGCM(key)
	if err != nil {
		return "", err
	}
	n := gcm.NonceSize()
	if len(sealed) < n {
		return "", errors.New("bản mã quá ngắn")
	}
	plain, err := gcm.Open(nil, sealed[:n], sealed[n:], nil)
	return string(plain), err
}

func Rebuild(ks KeyStore, events []Event) (map[string]string, error) {
	out := map[string]string{}
	for _, e := range events {
		key, err := ks.Get(e.UserID)
		if errors.Is(err, ErrForgotten) {
			continue
		}
		if err != nil {
			return nil, fmt.Errorf("khóa của %s: %w", e.UserID, err)
		}
		phone, err := open(key, e.Sealed)
		if err != nil {
			return nil, fmt.Errorf("giải mã cho %s: %w", e.UserID, err)
		}
		out[e.UserID] = phone
	}
	return out, nil
}
