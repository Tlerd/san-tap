package content

import "fmt"

// Error points at one place in a content file.
type Error struct {
	File string
	Line int
	Msg  string
}

func (e *Error) Error() string { return fmt.Sprintf("%s:%d: %s", e.File, e.Line, e.Msg) }

func errAt(file string, line int, format string, args ...any) *Error {
	return &Error{File: file, Line: max(line, 1), Msg: fmt.Sprintf(format, args...)}
}
