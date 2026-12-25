package exercise

import (
	"io"
	"net/http"
	"slices"
	"strings"
	"testing"
)

var checkout = Contract{Consumer: "checkout", URL: "/quote", Fields: []Field{
	{Path: "discountVnd", Type: "integer"},
	{Path: "price.amountVnd", Type: "integer"},
	{Path: "price.currency", Type: "string", Equals: "VND"},
}}

func serve(status int, body string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/quote" || r.Method != http.MethodGet {
			status = http.StatusNotFound
		}
		w.WriteHeader(status)
		_, _ = io.WriteString(w, body)
	})
}

// check so phần "bên dùng: path" của từng dòng, không quan tâm câu lý do và thứ tự.
func check(t *testing.T, h http.Handler, contracts []Contract, why string, want ...string) {
	t.Helper()
	var got []string
	for _, line := range Verify(h, contracts) {
		parts := strings.SplitN(line, ":", 3)
		if len(parts) < 3 {
			t.Fatalf("Dòng phải có dạng \"bên dùng: path: lý do\", nhận %q", line)
		}
		got = append(got, parts[0]+": "+strings.TrimSpace(parts[1]))
	}
	slices.Sort(got)
	slices.Sort(want)
	if !slices.Equal(got, want) {
		t.Errorf("%s\n  muốn vi phạm %v\n  nhận %v", why, want, got)
	}
}

const ok = `{"discountVnd":30000,"price":{"amountVnd":180000,"currency":"VND"},"note":"mới thêm"}`

func TestVerify(t *testing.T) {
	one := []Contract{checkout}
	t.Run("đúng hợp đồng, có thêm field lạ thì vẫn qua", func(t *testing.T) {
		check(t, serve(200, ok), one, "Thêm field không phá ai cả.")
	})
	t.Run("đổi tên field bị bắt", func(t *testing.T) {
		check(t, serve(200, strings.Replace(ok, "discountVnd", "discountAmountVnd", 1)), one,
			"checkout đọc discountVnd, response không còn field đó.", "checkout: discountVnd")
	})
	t.Run("chuỗi thay cho số, null, và số lẻ đều là vi phạm", func(t *testing.T) {
		body := `{"discountVnd":null,"price":{"amountVnd":"180000","currency":"VND"}}`
		check(t, serve(200, body), one, "null và \"180000\" không phải integer.", "checkout: discountVnd", "checkout: price.amountVnd")
		check(t, serve(200, strings.Replace(ok, "180000", "1800.5", 1)), one, "1800.5 không phải số nguyên.", "checkout: price.amountVnd")
	})
	t.Run("sai giá trị cố định", func(t *testing.T) {
		check(t, serve(200, strings.Replace(ok, `"VND"`, `"USD"`, 1)), one,
			"Kiểu vẫn là string, nhưng checkout chỉ hiểu VND.", "checkout: price.currency")
	})
	t.Run("kiểm mọi bên dùng, không dừng ở bên đầu", func(t *testing.T) {
		report := Contract{Consumer: "report", URL: "/quote", Fields: []Field{{Path: "peak", Type: "boolean"}}}
		check(t, serve(200, `{"price":{"amountVnd":180000,"currency":"VND"}}`), []Contract{checkout, report},
			"Cả hai bên đều phải được báo.", "checkout: discountVnd", "report: peak")
	})
	t.Run("handler trả lỗi là vi phạm status", func(t *testing.T) {
		check(t, serve(500, `{}`), one, "Status 500 thì không cần xét field.", "checkout: status")
	})
}
