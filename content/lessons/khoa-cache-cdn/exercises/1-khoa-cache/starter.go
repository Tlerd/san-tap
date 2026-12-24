package exercise

import "net/url"

type Request struct {
	Path   string
	Query  url.Values
	Lang   string // header Accept-Language, ví dụ "en-US,en;q=0.9"
	Tier   string // hạng giá lấy từ phiên: "", "member", "gold"
	UserID string
}

// Key trả khóa cache và cho biết response có được cache chung không.
func Key(r Request) (string, bool) {
	return r.Path, true
}
