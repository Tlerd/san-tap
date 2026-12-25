package exercise

import (
	"errors"
	"fmt"
	"testing"
	"time"
)

func h(n int) time.Time { return time.Date(2026, 12, 25, 0, 0, 0, 0, time.UTC).Add(time.Duration(n) * time.Hour) }

// Mỗi file WAL dài 2 giờ: seq 1 là 00:00-02:00.
func wals(seqs ...int) []Segment {
	var out []Segment
	for _, s := range seqs {
		out = append(out, Segment{s, h(2 * (s - 1)), h(2 * s)})
	}
	return out
}

func expect(t *testing.T, bases []Base, ws []Segment, target time.Time, id string, seqs ...int) {
	t.Helper()
	got, s, err := Plan(bases, ws, target)
	if err != nil || got != id || fmt.Sprint(s) != fmt.Sprint(seqs) {
		t.Fatalf("Muốn bản %q và WAL %v; nhận bản %q, WAL %v, lỗi %v", id, seqs, got, s, err)
	}
}

func TestPlan(t *testing.T) {
	bases := []Base{
		{"b-10h", h(10), h(11), true},
		{"b-02h", h(2), h(3), true},
	}

	t.Run("chọn bản mới nhất đã xong trước mốc, chỉ lấy WAL cần", func(t *testing.T) {
		expect(t, bases, wals(9, 1, 2, 3, 4, 5, 6, 7, 8), h(13), "b-10h", 6, 7)
	})

	t.Run("mốc nằm trong lúc bản đang chạy thì dùng bản cũ hơn", func(t *testing.T) {
		expect(t, bases, wals(1, 2, 3, 4, 5, 6, 7), h(10).Add(30*time.Minute), "b-02h", 2, 3, 4, 5, 6)
	})

	t.Run("bản mới nhất bị hỏng thì lùi về bản trước", func(t *testing.T) {
		broken := []Base{{"b-10h", h(10), h(11), false}, bases[1]}
		expect(t, broken, wals(1, 2, 3, 4, 5, 6, 7), h(12), "b-02h", 2, 3, 4, 5, 6, 7)
	})

	t.Run("thiếu một file WAL thì không được giả vờ khôi phục được", func(t *testing.T) {
		_, _, err := Plan(bases, wals(1, 2, 3, 4, 5, 6, 8, 9), h(15))
		if !errors.Is(err, ErrNoPlan) {
			t.Fatalf("WAL 7 bị mất: muốn ErrNoPlan, nhận %v", err)
		}
	})

	t.Run("lỗ hổng cũ hơn bản mới nhất không cản trở", func(t *testing.T) {
		expect(t, bases, wals(2, 6, 7), h(13), "b-10h", 6, 7)
	})

	t.Run("không có bản nào xong trước mốc", func(t *testing.T) {
		if _, _, err := Plan(bases, wals(1, 2), h(1)); !errors.Is(err, ErrNoPlan) {
			t.Fatalf("Muốn ErrNoPlan, nhận %v", err)
		}
	})
}
