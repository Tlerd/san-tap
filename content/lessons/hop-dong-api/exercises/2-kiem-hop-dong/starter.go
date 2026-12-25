package exercise

import "net/http"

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
	return nil
}
