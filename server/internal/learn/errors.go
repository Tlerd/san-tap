package learn

import "errors"

// The kinds of failure a caller can tell apart with errors.Is.
var (
	ErrNotFound = errors.New("not found")
	ErrInvalid  = errors.New("invalid input")
	ErrLocked   = errors.New("locked")
)

// Error carries a Vietnamese sentence for the learner.
type Error struct {
	Kind    error
	Message string
}

func (e *Error) Error() string { return e.Message }
func (e *Error) Unwrap() error { return e.Kind }

func fail(kind error, message string) error { return &Error{kind, message} }
