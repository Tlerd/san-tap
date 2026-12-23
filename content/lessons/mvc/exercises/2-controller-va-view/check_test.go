package exercise

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

type fakeModel struct {
	err   error
	calls int
}

func (f *fakeModel) Book(court, start, hours int, customer string) (Booking, error) {
	f.calls++
	if f.err != nil {
		return Booking{}, f.err
	}
	return Booking{ID: 7, Court: court, Start: start, End: start + hours, Price: 12345, Customer: customer, OwnerNote: "khách hay bùng"}, nil
}

func post(m Booker, accept, start, customer string) *httptest.ResponseRecorder {
	form := url.Values{"court": {"3"}, "start": {start}, "hours": {"2"}, "customer": {customer}}
	req := httptest.NewRequest("POST", "/bookings", strings.NewReader(form.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("Accept", accept)
	rec := httptest.NewRecorder()
	NewHandler(m).ServeHTTP(rec, req)
	return rec
}

func TestWeb(t *testing.T) {
	t.Run("JSON có đúng ba field và không lộ dữ liệu nội bộ", func(t *testing.T) {
		rec := post(&fakeModel{}, "application/json", "19", "An")
		if rec.Code != 201 || rec.Header().Get("Content-Type") != "application/json" {
			t.Fatalf("Muốn 201 và application/json, nhận %d %q", rec.Code, rec.Header().Get("Content-Type"))
		}
		var got map[string]any
		if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
			t.Fatalf("Body không phải JSON: %q", rec.Body.String())
		}
		if len(got) != 3 || fmt.Sprint(got["id"], got["court"], got["price"]) != "7 3 12345" {
			t.Errorf("Muốn đúng {id:7, court:3, price:12345} (giá do Model trả), nhận %s. Đừng encode cả struct Booking", rec.Body.String())
		}
	})

	t.Run("HTML cho trình duyệt, tên khách được mã hóa", func(t *testing.T) {
		rec := post(&fakeModel{}, "text/html", "19", "<script>alert(1)</script>")
		body := rec.Body.String()
		if rec.Code != 201 || rec.Header().Get("Content-Type") != "text/html; charset=utf-8" {
			t.Fatalf("Muốn 201 và text/html; charset=utf-8, nhận %d %q", rec.Code, rec.Header().Get("Content-Type"))
		}
		if strings.Contains(body, "<script>") {
			t.Errorf("Tên khách lọt vào HTML nguyên văn, trình duyệt sẽ chạy nó. Dùng html/template. Body: %q", body)
		}
		if !strings.Contains(body, "&lt;script&gt;") || !strings.Contains(body, "12345") || strings.Contains(body, "khách hay bùng") {
			t.Errorf("Trang cần có tên khách (đã mã hóa) và giá từ Model, không có ghi chú nội bộ. Nhận %q", body)
		}
	})

	t.Run("lỗi nghiệp vụ đổi đúng status", func(t *testing.T) {
		for _, c := range []struct {
			err  error
			want int
		}{{ErrInvalid, 400}, {ErrTaken, 409}, {fmt.Errorf("lưu: %w", ErrTaken), 409}, {errors.New("disk /var/db hỏng"), 500}} {
			rec := post(&fakeModel{err: c.err}, "application/json", "19", "An")
			if rec.Code != c.want {
				t.Errorf("Model trả %q: muốn %d, nhận %d", c.err, c.want, rec.Code)
			}
			if c.want == 500 && strings.Contains(rec.Body.String(), "/var/db") {
				t.Errorf("Response 500 lộ chi tiết nội bộ: %q", rec.Body.String())
			}
		}
	})

	t.Run("giờ không phải số bị chặn trước Model", func(t *testing.T) {
		m := &fakeModel{}
		rec := post(m, "application/json", "tối", "An")
		if rec.Code != 400 || m.calls != 0 {
			t.Errorf("Muốn 400 và không gọi Model, nhận %d, gọi %d lần", rec.Code, m.calls)
		}
	})
}
