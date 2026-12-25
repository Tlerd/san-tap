package exercise

import (
	"strconv"
	"strings"
)

type Span struct {
	TraceID, SpanID, ParentID string
	Sampled                   bool
}

func isHex(s string, n int) bool {
	return len(s) == n && strings.Trim(s, "0123456789abcdef") == ""
}

// Parse trả Span với SpanID là id của phía gọi.
func Parse(header string) (Span, bool) {
	p := strings.Split(header, "-")
	if len(p) != 4 || p[0] != "00" || !isHex(p[1], 32) || !isHex(p[2], 16) || !isHex(p[3], 2) {
		return Span{}, false
	}
	if strings.Trim(p[1], "0") == "" || strings.Trim(p[2], "0") == "" {
		return Span{}, false
	}
	flags, _ := strconv.ParseUint(p[3], 16, 8)
	return Span{TraceID: p[1], SpanID: p[2], Sampled: flags&1 == 1}, true
}

func Start(header string, newID func(n int) string) Span {
	s := Span{SpanID: newID(8), Sampled: true}
	if in, ok := Parse(header); ok {
		s.TraceID, s.ParentID, s.Sampled = in.TraceID, in.SpanID, in.Sampled
	} else {
		s.TraceID = newID(16)
	}
	return s
}

func Header(s Span) string {
	flags := "00"
	if s.Sampled {
		flags = "01"
	}
	return "00-" + s.TraceID + "-" + s.SpanID + "-" + flags
}
