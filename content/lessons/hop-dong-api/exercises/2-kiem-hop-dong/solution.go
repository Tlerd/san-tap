package exercise

import (
	"encoding/json"
	"math"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
)

type Field struct {
	Path   string // ví dụ "price.amountVnd"
	Type   string // "string", "integer", "boolean"
	Equals string // rỗng = giá trị nào cũng được
}

type Contract struct {
	Consumer string
	URL      string
	Fields   []Field
}

// Verify gọi handler thật và liệt kê vi phạm: "bên dùng: path: lý do".
func Verify(h http.Handler, contracts []Contract) []string {
	var out []string
	for _, c := range contracts {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, c.URL, nil))
		if rec.Code != http.StatusOK {
			out = append(out, c.Consumer+": status: nhận "+strconv.Itoa(rec.Code))
			continue
		}
		var body map[string]any
		_ = json.Unmarshal(rec.Body.Bytes(), &body) // body hỏng thì mọi field đều thiếu
		for _, f := range c.Fields {
			if why := problem(lookup(body, f.Path), f); why != "" {
				out = append(out, c.Consumer+": "+f.Path+": "+why)
			}
		}
	}
	return out
}

func lookup(body map[string]any, path string) any {
	var v any = body
	for _, key := range strings.Split(path, ".") {
		m, _ := v.(map[string]any)
		v = m[key]
	}
	return v
}

func problem(v any, f Field) string {
	if v == nil {
		return "thiếu hoặc null"
	}
	ok := false
	switch f.Type {
	case "string":
		s, is := v.(string)
		ok = is && (f.Equals == "" || s == f.Equals)
	case "integer":
		n, is := v.(float64)
		ok = is && n == math.Trunc(n)
	case "boolean":
		_, ok = v.(bool)
	}
	if !ok {
		return "sai kiểu hoặc sai giá trị"
	}
	return ""
}
