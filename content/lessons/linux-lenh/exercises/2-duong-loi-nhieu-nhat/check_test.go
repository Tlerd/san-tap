package exercise

import (
	"errors"
	"io"
	"slices"
	"strings"
	"testing"
	"testing/iotest"
)

const log = `19:00:01 /api/book 502 812
19:00:02 /api/book 200 500
19:00:03 /api/login 500 20
19:00:04 /api/courts 404 500
19:00:05 /api/book 503 90
dong hong
19:00:06 /api/pay abc 3

19:00:07 /api/pay 500 10
19:00:08 /api/a500 200 10
`

func top(t *testing.T, in string, n int) []Count {
	t.Helper()
	got, err := Top(strings.NewReader(in), n)
	if err != nil {
		t.Fatalf("không mong lỗi, nhận %v", err)
	}
	return got
}

func TestTop(t *testing.T) {
	t.Run("lọc đúng cột mã và sắp theo số lần", func(t *testing.T) {
		want := []Count{{"/api/book", 2}, {"/api/login", 1}, {"/api/pay", 1}}
		if got := top(t, log, 10); !slices.Equal(got, want) {
			t.Errorf("muốn %v, nhận %v. Lọc theo cột 3, không tìm chữ 500 trong cả dòng", want, got)
		}
	})
	t.Run("bằng nhau thì theo đường dẫn", func(t *testing.T) {
		in := "t /d 500 1\nt /b 500 1\nt /c 500 1\nt /a 500 1\nt /e 500 1\n"
		want := []Count{{"/a", 1}, {"/b", 1}, {"/c", 1}}
		for range 20 {
			if got := top(t, in, 3); !slices.Equal(got, want) {
				t.Fatalf("muốn %v, nhận %v. Map không có thứ tự cố định", want, got)
			}
		}
	})
	t.Run("sắp theo số chứ không theo chữ", func(t *testing.T) {
		in := strings.Repeat("t /x 500 1\n", 9) + strings.Repeat("t /y 500 1\n", 10)
		if got := top(t, in, 1); !slices.Equal(got, []Count{{"/y", 10}}) {
			t.Errorf("muốn [{/y 10}], nhận %v", got)
		}
	})
	t.Run("không có lỗi nào", func(t *testing.T) {
		if got := top(t, "t /a 200 1\n", 3); len(got) != 0 {
			t.Errorf("muốn rỗng, nhận %v", got)
		}
	})
	t.Run("đọc hỏng giữa chừng thì báo lỗi", func(t *testing.T) {
		boom := errors.New("đĩa hỏng")
		r := io.MultiReader(strings.NewReader("t /a 500 1\n"), iotest.ErrReader(boom))
		if got, err := Top(r, 3); !errors.Is(err, boom) {
			t.Errorf("muốn lỗi đọc, nhận %v và %v. Hỏi scanner.Err() sau vòng lặp", got, err)
		}
	})
}
