package exercise

import (
	"net/url"
	"strings"
)

type Request struct {
	Path   string
	Query  url.Values
	Lang   string // header Accept-Language, ví dụ "en-US,en;q=0.9"
	Tier   string // hạng giá lấy từ phiên: "", "member", "gold"
	UserID string
}

// Key trả khóa cache và cho biết response có được cache chung không.
func Key(r Request) (string, bool) {
	if strings.HasPrefix(r.Path, "/api/me") {
		return "", false
	}
	lang := "vi"
	if strings.HasPrefix(strings.ToLower(r.Lang), "en") {
		lang = "en"
	}
	tier := r.Tier
	if tier == "" {
		tier = "guest"
	}
	q := url.Values{}
	q.Set("court", r.Query.Get("court"))
	q.Set("date", r.Query.Get("date"))
	q.Set("lang", lang)
	q.Set("tier", tier)
	return r.Path + "?" + q.Encode(), true
}
