package exercise

import (
	"slices"
	"strings"
	"testing"
	"time"
)

func input() []Event {
	return []Event{
		{"2026-03-01T09:20:00+07:00", "ops", "key_locked"},
		{"2026-03-01T01:40:00Z", "api", "started"},
		{"2026-03-01T02:05:00Z", "alert", "detected"},
		{"2026-03-01T09:05:00+07:00", "alert", "detected"},
		{"2026-03-01T02:30:00Z", "alert", "detected"},
		{"2026-03-01T02:05:00Z", "api", "spike"},
	}
}

func build(t *testing.T) []Entry {
	t.Helper()
	tl, err := Build(input())
	if err != nil {
		t.Fatalf("Build lỗi: %v", err)
	}
	return tl
}

func TestTimeline(t *testing.T) {
	t.Run("sắp theo thời điểm thật và đổi về UTC", func(t *testing.T) {
		var got []string
		for _, e := range build(t) {
			got = append(got, e.At.Format("15:04Z07:00")+" "+e.Source+" "+e.Kind)
		}
		want := "01:40Z api started|02:05Z alert detected|02:05Z api spike|02:20Z ops key_locked|02:30Z alert detected"
		if strings.Join(got, "|") != want {
			t.Errorf("Muốn\n%s\nnhận\n%s", want, strings.Join(got, "|"))
		}
	})
	t.Run("không sửa đầu vào và báo giờ sai", func(t *testing.T) {
		in := input()
		if _, err := Build(in); err != nil || !slices.Equal(in, input()) {
			t.Error("Build không được sửa slice đầu vào.")
		}
		if _, err := Build([]Event{{"01/03/2026 09:00", "ops", "x"}}); err == nil {
			t.Error("Giờ sai định dạng phải trả lỗi, không được thành năm 0001.")
		}
	})
	t.Run("lấy sự kiện đầu tiên của mỗi mốc", func(t *testing.T) {
		tl := build(t)
		for to, want := range map[string]time.Duration{"detected": 25 * time.Minute, "key_locked": 40 * time.Minute} {
			if got, err := Since(tl, "started", to); err != nil || got != want {
				t.Errorf("started -> %s muốn %v, nhận %v (%v)", to, want, got, err)
			}
		}
	})
	t.Run("thiếu mốc hoặc sai thứ tự thì lỗi", func(t *testing.T) {
		tl := build(t)
		if d, err := Since(tl, "started", "recovered"); err == nil {
			t.Errorf("Chưa có recovered thì phải lỗi, nhận %v", d)
		}
		if d, err := Since(tl, "nothing", "detected"); err == nil {
			t.Errorf("Không có mốc đầu thì phải lỗi, nhận %v", d)
		}
		if d, err := Since(tl, "key_locked", "started"); err == nil {
			t.Errorf("Mốc sau xảy ra trước mốc đầu thì phải lỗi, nhận %v", d)
		}
	})
}
