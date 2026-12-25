package exercise

import (
	"errors"
	"testing"
	"time"
)

func at(day, h, m int) time.Time { return time.Date(2027, 3, day, h, m, 0, 0, vn) }

var court = Court{Open: 6 * 60, Close: 24 * 60, Normal: 100_000, Peak: 150_000}
var now = at(1, 8, 0)

func price(t *testing.T, start, end time.Time, want int) {
	t.Helper()
	if got, err := Quote(court, now, start, end); err != nil || got != want {
		t.Errorf("%s tới %s: muốn %d, nhận %d, lỗi %v", start.Format("15:04 MST"), end.Format("15:04 MST"), want, got, err)
	}
}

func refuse(t *testing.T, c Court, start, end time.Time, want error) {
	t.Helper()
	if _, err := Quote(c, now, start, end); !errors.Is(err, want) {
		t.Errorf("%s tới %s: muốn %q, nhận %v", start.Format("02/01 15:04"), end.Format("02/01 15:04"), want, err)
	}
}

func TestQuote(t *testing.T) {
	t.Run("giá tính theo từng nửa giờ", func(t *testing.T) {
		price(t, at(2, 9, 0), at(2, 10, 0), 100_000)
		price(t, at(2, 16, 30), at(2, 18, 0), 200_000)
		price(t, at(2, 20, 0), at(2, 22, 0), 250_000)
	})

	t.Run("giờ gửi bằng UTC vẫn tính theo giờ Việt Nam", func(t *testing.T) {
		price(t, at(2, 18, 0).UTC(), at(2, 19, 0).UTC(), 150_000)
		refuse(t, court, at(2, 5, 0).UTC(), at(2, 6, 0).UTC(), ErrClosed)
	})

	t.Run("đá tới đúng nửa đêm thì được, qua ngày thì không", func(t *testing.T) {
		price(t, at(2, 23, 0), at(3, 0, 0), 100_000)
		refuse(t, court, at(2, 23, 0), at(3, 1, 0), ErrClosed)
		refuse(t, court, at(2, 22, 0), at(3, 23, 0), ErrClosed)
	})

	t.Run("ngoài giờ mở cửa", func(t *testing.T) {
		short := Court{Open: 6 * 60, Close: 22 * 60, Normal: 1, Peak: 1}
		refuse(t, short, at(2, 21, 30), at(2, 22, 30), ErrClosed)
		refuse(t, short, at(2, 5, 30), at(2, 6, 30), ErrClosed)
	})

	t.Run("khung giờ lẻ hoặc quá ngắn", func(t *testing.T) {
		refuse(t, court, at(2, 9, 15), at(2, 10, 15), ErrBadSlot)
		refuse(t, court, at(2, 9, 0), at(2, 9, 30), ErrBadSlot)
		refuse(t, court, at(2, 10, 0), at(2, 9, 0), ErrBadSlot)
		refuse(t, court, at(2, 9, 0), at(2, 10, 0).Add(time.Second), ErrBadSlot)
	})

	t.Run("không đặt giờ đã qua", func(t *testing.T) {
		refuse(t, court, at(1, 7, 0), at(1, 8, 0), ErrPast)
		refuse(t, court, now, at(1, 9, 0), ErrPast)
	})
}
