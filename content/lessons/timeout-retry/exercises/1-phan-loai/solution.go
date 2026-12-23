package exercise

import (
	"context"
	"errors"
)

var ErrNotSent = errors.New("chưa gửi được request")

type State string

const (
	Succeeded State = "succeeded"
	Failed    State = "failed"
	Unknown   State = "unknown"
)

// Classify nói kết cục của một lần thử và có nên thử lại không.
func Classify(status int, err error, repeatable bool) (State, bool) {
	if err != nil {
		switch {
		case errors.Is(err, ErrNotSent):
			return Failed, true
		case errors.Is(err, context.Canceled):
			return Unknown, false
		}
		return Unknown, repeatable
	}
	switch {
	case status >= 200 && status < 300:
		return Succeeded, false
	case status == 429 || status == 503:
		return Failed, true
	case status >= 500:
		return Unknown, repeatable
	}
	return Failed, false
}
