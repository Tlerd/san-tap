package exercise

import (
	"bytes"
	"errors"
	"io"
	"strings"
	"testing"
)

type fake struct {
	links map[string]string
	tries []string
	fail  error
}

func (f *fake) Insert(code, url string) error {
	f.tries = append(f.tries, code)
	if f.fail != nil {
		return f.fail
	}
	if _, ok := f.links[code]; ok {
		return ErrTaken
	}
	f.links[code] = url
	return nil
}

type cycle struct{ n byte }

func (c *cycle) Read(p []byte) (int, error) {
	for i := range p {
		p[i] = c.n
		c.n++
	}
	return len(p), nil
}

func TestShorten(t *testing.T) {
	t.Run("chọn ký tự đều", func(t *testing.T) {
		all := make([]byte, 256)
		for i := range all {
			all[i] = byte(i)
		}
		code, err := NewCode(bytes.NewReader(all), 248)
		if err != nil || len(code) != 248 {
			t.Fatalf("256 byte đủ cho 248 ký tự, nhận %d ký tự, lỗi %v", len(code), err)
		}
		for _, c := range alphabet {
			if n := strings.Count(code, string(c)); n != 4 {
				t.Errorf("ký tự %c xuất hiện %d lần, muốn 4. Lấy b%%62 cho cả 256 byte làm tám ký tự đầu được chọn nhiều hơn", c, n)
				break
			}
		}
		if code, err := NewCode(bytes.NewReader([]byte{255, 250, 248, 61}), 1); err != nil || code != "z" {
			t.Errorf("byte từ 248 trở lên phải bị bỏ: muốn \"z\", nhận %q %v", code, err)
		}
	})
	t.Run("nguồn ngẫu nhiên lỗi thì trả lỗi", func(t *testing.T) {
		if _, err := NewCode(bytes.NewReader([]byte{1, 2}), 7); err == nil || errors.Is(err, ErrBadURL) {
			t.Errorf("chỉ có 2 byte cho 7 ký tự: muốn lỗi, nhận %v", err)
		}
	})
	t.Run("chỉ nhận http và https", func(t *testing.T) {
		f := &fake{links: map[string]string{}}
		for _, bad := range []string{"javascript:alert(1)", "data:text/html,x", "/match/1", "https://", "ftp://x.example/a", ""} {
			if _, err := Create(f, &cycle{}, bad); !errors.Is(err, ErrBadURL) {
				t.Errorf("%q: muốn ErrBadURL, nhận %v", bad, err)
			}
		}
		if len(f.tries) != 0 {
			t.Errorf("URL sai thì không được ghi gì, đã ghi %v", f.tries)
		}
		code, err := Create(f, &cycle{}, "https://san.example/match/42")
		if err != nil || len(code) != 7 || f.links[code] != "https://san.example/match/42" {
			t.Errorf("muốn mã 7 ký tự được lưu, nhận %q %v", code, err)
		}
	})
	t.Run("trùng mã thì sinh mã khác, không đè", func(t *testing.T) {
		f := &fake{links: map[string]string{"0123456": "https://cu.example"}}
		code, err := Create(f, &cycle{}, "https://moi.example")
		if err != nil || code == "0123456" || f.links["0123456"] != "https://cu.example" {
			t.Errorf("mã đầu đã có: muốn mã khác và link cũ còn nguyên, nhận %q %v", code, err)
		}
		f = &fake{links: map[string]string{}, fail: ErrTaken}
		_, err = Create(f, &cycle{}, "https://moi.example")
		if !errors.Is(err, ErrTaken) || len(f.tries) != 5 {
			t.Errorf("trùng mãi: muốn ErrTaken sau đúng 5 lần, nhận %v sau %d lần", err, len(f.tries))
		}
	})
	t.Run("lỗi database không thử lại", func(t *testing.T) {
		f := &fake{fail: io.ErrClosedPipe}
		code, err := Create(f, &cycle{}, "https://moi.example")
		if !errors.Is(err, io.ErrClosedPipe) || code != "" || len(f.tries) != 1 {
			t.Errorf("muốn trả ngay lỗi database, không kèm mã; nhận %q %v sau %d lần", code, err, len(f.tries))
		}
	})
}
