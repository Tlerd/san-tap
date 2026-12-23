package exercise

import "errors"

var ErrNotSent = errors.New("chưa gửi được request")

type State string

const (
	Succeeded State = "succeeded"
	Failed    State = "failed"
	Unknown   State = "unknown"
)

// Classify đang coi mọi lỗi là thất bại và gửi lại mọi thứ.
func Classify(status int, err error, repeatable bool) (State, bool) {
	if err != nil || status >= 300 {
		return Failed, true
	}
	return Succeeded, false
}
