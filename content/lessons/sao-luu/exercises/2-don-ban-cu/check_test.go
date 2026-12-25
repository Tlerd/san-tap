package exercise

import (
	"fmt"
	"testing"
	"time"
)

var now = time.Date(2027, 1, 20, 12, 0, 0, 0, time.UTC) // thứ Tư

func on(s string, verified bool) Backup {
	t, err := time.Parse("2006-01-02", s)
	if err != nil {
		panic(err)
	}
	return Backup{ID: s, At: t, Verified: verified}
}

func expect(t *testing.T, bs []Backup, want ...string) {
	t.Helper()
	if got := ToDelete(bs, now); fmt.Sprint(got) != fmt.Sprint(want) {
		t.Fatalf("Muốn xóa %v, nhận %v", want, got)
	}
}

func TestToDelete(t *testing.T) {
	t.Run("mọi bản trong 7 ngày được giữ", func(t *testing.T) {
		expect(t, []Backup{on("2027-01-19", true), on("2027-01-18", false), on("2027-01-14", false)})
	})

	t.Run("cũ hơn thì mỗi tuần giữ bản mới nhất", func(t *testing.T) {
		expect(t, []Backup{on("2027-01-04", false), on("2027-01-19", true), on("2027-01-08", false), on("2027-01-05", false), on("2027-01-11", false)},
			"2027-01-04", "2027-01-05")
	})

	t.Run("tuần ISO vắt qua năm mới được tính là một tuần", func(t *testing.T) {
		expect(t, []Backup{on("2026-12-29", false), on("2027-01-02", false), on("2027-01-19", true)}, "2026-12-29")
	})

	t.Run("quá 35 ngày thì xóa", func(t *testing.T) {
		expect(t, []Backup{on("2026-11-01", false), on("2026-12-01", false), on("2027-01-19", true)}, "2026-11-01", "2026-12-01")
	})

	t.Run("bản đã khôi phục thử mới nhất không bao giờ bị xóa", func(t *testing.T) {
		expect(t, []Backup{on("2026-10-01", true), on("2026-09-01", true), on("2027-01-19", false)}, "2026-09-01")
	})
}
