package exercise

import (
	"errors"
	"fmt"
	"math/rand/v2"
	"testing"
)

// parse gọi ParseSlot và biến panic thành lỗi của test.
func parse(t *testing.T, s string) (start, end int, err error) {
	t.Helper()
	defer func() {
		if r := recover(); r != nil {
			t.Fatalf("ParseSlot(%q) panic: %v", s, r)
		}
	}()
	return ParseSlot(s)
}

// check kiểm bất biến: kết quả hợp lệ viết lại được đúng chuỗi đầu vào.
func check(t *testing.T, s string) {
	t.Helper()
	a, b, err := parse(t, s)
	if err != nil {
		return
	}
	if a < 0 || b > 1440 || b <= a {
		t.Fatalf("ParseSlot(%q) nhận khung vô lý %d-%d", s, a, b)
	}
	if back := fmt.Sprintf("%02d:%02d-%02d:%02d", a/60, a%60, b/60, b%60); back != s {
		t.Fatalf("ParseSlot(%q) nhận nhưng đọc thành %q", s, back)
	}
}

func TestParseSlot(t *testing.T) {
	t.Run("khung hợp lệ đọc đúng", func(t *testing.T) {
		for s, want := range map[string][2]int{"19:00-20:00": {1140, 1200}, "00:00-00:30": {0, 30}, "23:00-24:00": {1380, 1440}} {
			a, b, err := parse(t, s)
			if err != nil || a != want[0] || b != want[1] {
				t.Errorf("%s: muốn %v, nhận %d, %d, %v", s, want, a, b, err)
			}
		}
	})

	t.Run("đầu vào xấu trả ErrSlot", func(t *testing.T) {
		for _, s := range []string{"", "-", "19:00", "19:00-", "1:00-2:00", "25:00-26:00", "19:60-20:00", "24:00-24:00", "20:00-19:00", "19:00-19:00", "+9:00-10:00", "19:00-20:00x", "19h00-20h00", "19:00-20:00-21:00"} {
			if _, _, err := parse(t, s); !errors.Is(err, ErrSlot) {
				t.Errorf("%q: muốn ErrSlot, nhận %v", s, err)
			}
		}
	})

	t.Run("20000 chuỗi ngẫu nhiên không làm hỏng", func(t *testing.T) {
		r := rand.New(rand.NewPCG(1, 2))
		const abc = "0123456789012345:-:- +x"
		for range 20000 {
			b := []byte("19:00-20:00")
			for range 1 + r.IntN(3) {
				b[r.IntN(len(b))] = abc[r.IntN(len(abc))]
			}
			check(t, string(b[:r.IntN(len(b)+1)]))
			check(t, string(b))
		}
	})
}

func FuzzParseSlot(f *testing.F) {
	for _, s := range []string{"19:00-20:00", "", ":-:", "99:99-99:99", "19:00-24:00"} {
		f.Add(s)
	}
	f.Fuzz(check)
}
