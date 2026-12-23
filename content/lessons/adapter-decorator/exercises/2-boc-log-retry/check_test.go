package exercise

import (
	"errors"
	"fmt"
	"strings"
	"testing"
)

// script trả lần lượt các lỗi, hết danh sách thì thành công.
func script(calls *int, errs ...error) SendFunc {
	return func(string, string) error {
		*calls++
		if *calls <= len(errs) {
			return errs[*calls-1]
		}
		return nil
	}
}

var busy = fmt.Errorf("%w: máy chủ bận", ErrTemporary)

func TestDecorators(t *testing.T) {
	t.Run("thử lại lỗi tạm thời rồi dừng khi thành công", func(t *testing.T) {
		calls := 0
		err := WithRetry(script(&calls, busy, busy), 5)("0901234567", "482913")
		if err != nil || calls != 3 {
			t.Errorf("Muốn thành công sau 3 lần gọi, nhận %d lần và lỗi %v", calls, err)
		}
	})

	t.Run("hết số lần thì trả lỗi cuối", func(t *testing.T) {
		calls := 0
		err := WithRetry(script(&calls, busy, busy, busy, busy), 2)("0901234567", "482913")
		if !errors.Is(err, ErrTemporary) || calls != 2 {
			t.Errorf("Muốn đúng 2 lần gọi và lỗi tạm thời, nhận %d lần và %v", calls, err)
		}
	})

	t.Run("lỗi không tạm thời thì không thử lại", func(t *testing.T) {
		bad := errors.New("sai số")
		calls := 0
		err := WithRetry(script(&calls, bad), 3)("0901234567", "482913")
		if err != bad || calls != 1 {
			t.Errorf("Muốn 1 lần gọi và đúng lỗi gốc, nhận %d lần và %v", calls, err)
		}
	})

	t.Run("log che số, không lộ mã, giữ nguyên lỗi", func(t *testing.T) {
		var lines []string
		bad := errors.New("sai khóa API")
		calls := 0
		f := WithLog(script(&calls, bad), func(l string) { lines = append(lines, l) })
		if err := f("0901234567", "482913"); err != bad {
			t.Errorf("Lớp log không được nuốt hay đổi lỗi, nhận %v", err)
		}
		_ = f("0901234567", "482913")
		if len(lines) != 2 {
			t.Fatalf("Hai lần gọi muốn 2 dòng log, nhận %d", len(lines))
		}
		all := strings.Join(lines, "\n")
		if strings.Contains(all, "482913") || strings.Contains(all, "0901234567") {
			t.Errorf("Log không được chứa mã OTP hay số đầy đủ:\n%s", all)
		}
		if !strings.Contains(lines[0], "090****567") || !strings.Contains(lines[0], "sai khóa API") || !strings.Contains(lines[1], "ok") {
			t.Errorf("Muốn số che 090****567, dòng đầu có nội dung lỗi, dòng sau có ok:\n%s", all)
		}
	})

	t.Run("Build ghi log cho từng lần gọi nhà cung cấp", func(t *testing.T) {
		var lines []string
		calls := 0
		err := Build(script(&calls, busy, busy), func(l string) { lines = append(lines, l) })("0901234567", "482913")
		if err != nil || calls != 3 || len(lines) != 3 {
			t.Errorf("Muốn 3 lần gọi, 3 dòng log, không lỗi. Nhận %d lần, %d dòng, lỗi %v. Lớp log phải nằm trong lớp retry", calls, len(lines), err)
		}
	})

	t.Run("Build giới hạn 3 lần", func(t *testing.T) {
		calls := 0
		_ = Build(script(&calls, busy, busy, busy, busy, busy), func(string) {})("0901234567", "482913")
		if calls != 3 {
			t.Errorf("Muốn đúng 3 lần gọi, nhận %d", calls)
		}
	})
}
