package exercise

import (
	"errors"
	"strconv"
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
	p.buf += string(chunk)
	var out []Request
	for {
		head, rest, ok := strings.Cut(p.buf, "\r\n\r\n")
		if !ok {
			return out, nil
		}
		lines := strings.Split(head, "\r\n")
		first := strings.Fields(lines[0])
		if len(first) != 3 {
			return out, ErrBadRequest
		}
		n := 0
		for _, line := range lines[1:] {
			name, value, _ := strings.Cut(line, ":")
			if !strings.EqualFold(name, "Content-Length") {
				continue
			}
			v, err := strconv.Atoi(strings.TrimSpace(value))
			if err != nil || v < 0 {
				return out, ErrBadRequest
			}
			n = v
		}
		if len(rest) < n {
			return out, nil
		}
		out = append(out, Request{Method: first[0], Path: first[1], Body: rest[:n]})
		p.buf = rest[n:]
	}
}
