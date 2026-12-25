package exercise

import (
	"slices"
	"strings"
	"testing"
)

const good = `{"courtId":"s3","startAt":"2026-12-25T19:00:00+07:00","minutes":90,"priceVnd":180000}`

func expect(t *testing.T, body string, why string, want ...string) {
	t.Helper()
	b, bad := DecodeBooking([]byte(body))
	if !slices.Equal(bad, want) {
		t.Errorf("%s\n  body: %s\n  muốn field sai %v, nhận %v", why, body, want, bad)
		return
	}
	if len(want) > 0 && b != (Booking{}) {
		t.Errorf("Khi có lỗi phải trả Booking{} rỗng, nhận %+v", b)
	}
}

func TestDecode(t *testing.T) {
	t.Run("đơn đúng được nhận nguyên vẹn", func(t *testing.T) {
		b, bad := DecodeBooking([]byte(good))
		if len(bad) != 0 || b.CourtID != "s3" || b.Minutes != 90 || b.PriceVND != 180000 || b.StartAt.Hour() != 19 {
			t.Errorf("Muốn nhận đơn đúng, nhận %+v và lỗi %v", b, bad)
		}
	})
	t.Run("giá kiểu chuỗi 180.000 bị từ chối, không tự đoán", func(t *testing.T) {
		expect(t, strings.Replace(good, `180000`, `"180.000"`, 1), "Đừng đổi chuỗi thành số giúp client.", "priceVnd")
	})
	t.Run("giá 180 là sai đơn vị, bị chặn bởi giá sàn", func(t *testing.T) {
		expect(t, strings.Replace(good, `180000`, `180`, 1), "180 đúng kiểu nhưng sai nghĩa: cần luật giá tối thiểu.", "priceVnd")
	})
	t.Run("thiếu field hoặc null đều là sai", func(t *testing.T) {
		expect(t, `{"courtId":"s3","startAt":"2026-12-25T19:00:00+07:00","minutes":null}`,
			"null và field vắng mặt không được biến thành số 0 rồi đi tiếp.", "minutes", "priceVnd")
	})
	t.Run("field lạ và field sai hoa thường bị bắt", func(t *testing.T) {
		expect(t, strings.Replace(good, `"priceVnd"`, `"PriceVnd"`, 1),
			"encoding/json khớp tên không phân biệt hoa thường; hợp đồng thì có.", "PriceVnd", "priceVnd")
		expect(t, strings.Replace(good, `{`, `{"status":"CONFIRMED",`, 1), "Client không được tự gửi thêm field.", "status")
	})
	t.Run("trả đủ mọi field sai trong một lần", func(t *testing.T) {
		expect(t, `{"courtId":"","startAt":"2026-12-25 19:00","minutes":45,"priceVnd":180000.5}`,
			"Đối tác phải thấy hết lỗi ngay lần đầu.", "courtId", "minutes", "priceVnd", "startAt")
	})
	t.Run("giờ không có múi giờ bị từ chối", func(t *testing.T) {
		expect(t, strings.Replace(good, `+07:00`, ``, 1), "Không có múi giờ thì server phải đoán, lệch 7 tiếng.", "startAt")
	})
	t.Run("body không phải object", func(t *testing.T) {
		expect(t, `[1,2]`, "Mảng không phải đơn đặt sân.", "body")
	})
}
