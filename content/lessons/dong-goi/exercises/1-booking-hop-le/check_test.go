package exercise

import (
	"errors"
	"reflect"
	"testing"
)

func TestBooking(t *testing.T) {
	t.Run("đơn hợp lệ được tạo đúng dữ liệu", func(t *testing.T) {
		b, err := NewBooking("An", 3, 1140, 1200)
		if err != nil || b == nil {
			t.Fatalf("19:00-20:00 hợp lệ, nhận %v", err)
		}
		if b.Customer() != "An" || b.Court() != 3 || b.Start() != 1140 || b.End() != 1200 {
			t.Errorf("Getter trả sai: %q %d %d %d", b.Customer(), b.Court(), b.Start(), b.End())
		}
		if _, err := NewBooking("An", 1, 300, 360); err != nil {
			t.Errorf("05:00-06:00 đúng giờ mở cửa phải được, nhận %v", err)
		}
		if _, err := NewBooking("An", 1, 1320, 1380); err != nil {
			t.Errorf("22:00-23:00 đúng giờ đóng cửa phải được, nhận %v", err)
		}
	})
	t.Run("đầu vào sai bị từ chối", func(t *testing.T) {
		cases := []struct {
			why               string
			name              string
			court, start, end int
		}{
			{"tên rỗng", "", 3, 1140, 1200},
			{"tên chỉ có dấu cách", "   ", 3, 1140, 1200},
			{"số sân 0", "An", 0, 1140, 1200},
			{"kết thúc trước bắt đầu", "An", 3, 1200, 1140},
			{"chỉ dài 30 phút", "An", 3, 1140, 1170},
			{"lệch bước 30 phút", "An", 3, 1145, 1215},
			{"trước giờ mở cửa", "An", 3, 270, 330},
			{"sau giờ đóng cửa", "An", 3, 1350, 1410},
		}
		for _, c := range cases {
			b, err := NewBooking(c.name, c.court, c.start, c.end)
			if !errors.Is(err, ErrInvalid) || b != nil {
				t.Errorf("%s: muốn nil và ErrInvalid, nhận booking=%v lỗi=%v", c.why, b != nil, err)
			}
		}
	})
	t.Run("mọi field đều được giấu", func(t *testing.T) {
		typ := reflect.TypeOf(Booking{})
		for i := range typ.NumField() {
			if f := typ.Field(i); f.IsExported() {
				t.Errorf("Field %s viết hoa nên package khác gán thẳng được. Hãy viết thường", f.Name)
			}
		}
	})
	t.Run("đổi giờ hợp lệ sửa đúng bản gốc", func(t *testing.T) {
		b, err := NewBooking("An", 3, 1140, 1200)
		if err != nil || b == nil {
			t.Fatalf("Không tạo được đơn hợp lệ: %v", err)
		}
		if err := b.Reschedule(1200, 1290); err != nil {
			t.Fatalf("Đổi sang 20:00-21:30 phải được, nhận %v", err)
		}
		if b.Start() != 1200 || b.End() != 1290 {
			t.Errorf("Sau Reschedule muốn 1200-1290, nhận %d-%d. Receiver giá trị chỉ sửa bản sao", b.Start(), b.End())
		}
	})
	t.Run("đổi giờ sai thì đơn giữ nguyên", func(t *testing.T) {
		b, err := NewBooking("An", 3, 1140, 1200)
		if err != nil || b == nil {
			t.Fatalf("Không tạo được đơn hợp lệ: %v", err)
		}
		if err := b.Reschedule(1140, 1150); !errors.Is(err, ErrInvalid) {
			t.Errorf("Đổi thành đơn 10 phút: muốn ErrInvalid, nhận %v", err)
		}
		if b.Start() != 1140 || b.End() != 1200 {
			t.Errorf("Đổi thất bại mà đơn thành %d-%d. Hãy kiểm tra xong mới gán", b.Start(), b.End())
		}
	})
}
