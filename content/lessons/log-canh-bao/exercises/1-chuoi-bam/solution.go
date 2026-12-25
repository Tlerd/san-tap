package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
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

func link(key []byte, seq int, actor, action, prev string) string {
	return sum(key, fmt.Sprintf("%d|%q|%q|%s", seq, actor, action, prev))
}

func Append(key []byte, log []Entry, actor, action string) []Entry {
	prev := ""
	if len(log) > 0 {
		prev = log[len(log)-1].MAC
	}
	seq := len(log) + 1
	return append(log, Entry{Seq: seq, Actor: actor, Action: action, MAC: link(key, seq, actor, action, prev)})
}

func Verify(key []byte, log []Entry, head string) error {
	prev := ""
	for i, e := range log {
		if e.Seq != i+1 || !hmac.Equal([]byte(e.MAC), []byte(link(key, e.Seq, e.Actor, e.Action, prev))) {
			return ErrTampered
		}
		prev = e.MAC
	}
	if prev != head {
		return ErrTampered
	}
	return nil
}
