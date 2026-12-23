package exercise

import (
	"errors"
	"strings"
)

var ErrBadRequest = errors.New("request không hợp lệ")

type Request struct {
	Method, Path, Body string
}

type Parser struct {
	buf string // phần chưa đủ thành request
}

// Feed nhận thêm một khúc byte và trả các request đã trọn.
func (p *Parser) Feed(chunk []byte) ([]Request, error) {
	// Đang coi mỗi khúc là đúng một request.
	head, body, _ := strings.Cut(string(chunk), "\r\n\r\n")
	parts := strings.Fields(head)
	if len(parts) < 3 {
		return nil, ErrBadRequest
	}
	return []Request{{Method: parts[0], Path: parts[1], Body: body}}, nil
}
