package exercise

import (
	"encoding/json"
	"slices"
	"strings"
	"testing"
	"time"
)

var confirmedAt = time.Date(2026, 2, 27, 9, 0, 0, 0, time.UTC)

// 18:00 UTC ngày 28/2 là 01:00 ngày 1/3 giờ Việt Nam.
func sample() Booking {
	return Booking{ID: "d42", VenueID: "v1", CourtID: "c2", CustomerName: "Nguyễn Văn A", Phone: "0900000000",
		StartAt: time.Date(2026, 2, 28, 18, 0, 0, 0, time.UTC), PriceVND: 200000}
}

func build(t *testing.T, id, typ string, b Booking) Event {
	t.Helper()
	e, err := BuildEvent(id, typ, b, confirmedAt)
	if err != nil {
		t.Fatalf("BuildEvent trả lỗi: %v", err)
	}
	return e
}

func TestEvent(t *testing.T) {
	t.Run("dữ liệu đủ cho hai bên nghe và không lộ người đặt", func(t *testing.T) {
		e := build(t, "e1", "BookingConfirmed", sample())
		var m map[string]any
		if err := json.Unmarshal(e.Data, &m); err != nil {
			t.Fatalf("Data phải là một object JSON: %v", err)
		}
		var keys []string
		for k := range m {
			keys = append(keys, k)
		}
		slices.Sort(keys)
		if got := strings.Join(keys, " "); got != "booking_id court_id price_vnd start_at venue_id" {
			t.Fatalf("Muốn đúng năm khóa booking_id court_id price_vnd start_at venue_id, nhận %q. Thiếu thì bên nghe phải gọi lại, thừa thì lộ dữ liệu", got)
		}
	})
	t.Run("time là lúc việc xảy ra", func(t *testing.T) {
		e := build(t, "e1", "BookingConfirmed", sample())
		if !e.Time.Equal(confirmedAt) {
			t.Fatalf("Time phải là occurredAt %v, không phải lúc gửi. Nhận %v", confirmedAt, e.Time)
		}
	})
	t.Run("phát lại sau khi giá đổi vẫn ra giá cũ, theo ngày chơi giờ Việt Nam", func(t *testing.T) {
		b := sample()
		e := build(t, "e1", "BookingConfirmed", b)
		b.PriceVND = 240000
		r := NewRevenue()
		if err := r.Handle(e); err != nil || r.Total["v1/2026-03-01"] != 200000 || len(r.Total) != 1 {
			t.Fatalf("Muốn v1/2026-03-01 = 200000, nhận %v, lỗi %v", r.Total, err)
		}
	})
	t.Run("giao lại không cộng hai lần, hủy thì trừ", func(t *testing.T) {
		r := NewRevenue()
		ok := build(t, "e1", "BookingConfirmed", sample())
		r.Handle(ok)
		r.Handle(ok)
		if got := r.Total["v1/2026-03-01"]; got != 200000 {
			t.Fatalf("Cùng event_id giao hai lần: muốn 200000, nhận %d", got)
		}
		cancel := build(t, "e2", "BookingCancelled", sample())
		r.Handle(cancel)
		r.Handle(cancel)
		if got := r.Total["v1/2026-03-01"]; got != 0 {
			t.Fatalf("Hủy (event_id khác, cùng đơn) phải trừ đúng một lần: muốn 0, nhận %d", got)
		}
	})
	t.Run("loại lạ bỏ qua, dữ liệu hỏng báo lỗi và giao lại vẫn tính được", func(t *testing.T) {
		r := NewRevenue()
		if err := r.Handle(Event{ID: "x", Type: "BookingRescheduled", Data: json.RawMessage(`{}`)}); err != nil || len(r.Total) != 0 {
			t.Fatalf("Loại sự kiện chưa biết phải được bỏ qua, nhận lỗi %v, tổng %v", err, r.Total)
		}
		good := build(t, "e9", "BookingConfirmed", sample())
		broken := good
		broken.Data = json.RawMessage(`{"price_vnd":"150k"}`)
		if err := r.Handle(broken); err == nil {
			t.Fatal("Data sai định dạng phải trả lỗi để tin không bị coi là xong")
		}
		r.Handle(good)
		if r.Total["v1/2026-03-01"] != 200000 {
			t.Fatalf("Đừng đánh dấu đã xử lý trước khi đọc được dữ liệu. Tổng %v", r.Total)
		}
	})
}
