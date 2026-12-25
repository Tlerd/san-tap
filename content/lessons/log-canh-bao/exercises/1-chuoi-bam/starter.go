package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
)

var ErrTampered = errors.New("audit log đã bị thay đổi")

type Entry struct {
	Seq    int
	Actor  string
	Action string
	MAC    string
}

func sum(key []byte, data string) string {
	h := hmac.New(sha256.New, key)
	h.Write([]byte(data))
	return hex.EncodeToString(h.Sum(nil))
}

func Append(key []byte, log []Entry, actor, action string) []Entry {
	return append(log, Entry{Seq: len(log) + 1, Actor: actor, Action: action, MAC: sum(key, actor+action)})
}

func Verify(key []byte, log []Entry, head string) error {
	for _, e := range log {
		if e.MAC != sum(key, e.Actor+e.Action) {
			return ErrTampered
		}
	}
	return nil
}
