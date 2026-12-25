package exercise

import (
	"bytes"
	"encoding/binary"
	"errors"
	"hash/crc32"
	"image"
	"image/gif"
	"image/jpeg"
	"image/png"
	"io"
	"regexp"
	"testing"
)

func picture(t *testing.T, format string) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, 10, 8))
	var b bytes.Buffer
	var err error
	switch format {
	case "png":
		err = png.Encode(&b, img)
	case "jpeg":
		err = jpeg.Encode(&b, img, nil)
	default:
		err = gif.Encode(&b, img, nil)
	}
	if err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

// header dựng phần đầu PNG khai kích thước lớn, không có điểm ảnh.
func header(w, h uint32) []byte {
	chunk := []byte("IHDR")
	chunk = binary.BigEndian.AppendUint32(chunk, w)
	chunk = binary.BigEndian.AppendUint32(chunk, h)
	chunk = append(chunk, 8, 6, 0, 0, 0)
	out := append([]byte("\x89PNG\r\n\x1a\n\x00\x00\x00\x0d"), chunk...)
	return binary.BigEndian.AppendUint32(out, crc32.ChecksumIEEE(chunk))
}

type counter struct{ n int }

func (c *counter) Read(p []byte) (int, error) {
	if c.n >= 10<<20 {
		return 0, io.EOF
	}
	c.n += len(p)
	clear(p)
	return len(p), nil
}

func TestAccept(t *testing.T) {
	t.Run("ảnh đúng được mã hóa lại và đặt tên mới", func(t *testing.T) {
		for format, ext := range map[string]string{"png": "png", "jpeg": "jpg"} {
			a, data, err := Accept(bytes.NewReader(picture(t, format)), 1<<20, 1000)
			b, _, err2 := Accept(bytes.NewReader(picture(t, format)), 1<<20, 1000)
			if err != nil || err2 != nil {
				t.Fatalf("%s hợp lệ: muốn nil, nhận %v %v", format, err, err2)
			}
			if !regexp.MustCompile(`^[A-Za-z0-9_-]{16,}\.`+ext+`$`).MatchString(a) || a == b {
				t.Errorf("Muốn tên ngẫu nhiên đuôi .%s và khác nhau mỗi lần, nhận %q và %q", ext, a, b)
			}
			if _, got, err := image.Decode(bytes.NewReader(data)); err != nil || got != format {
				t.Errorf("Kết quả phải là ảnh %s đọc được, nhận %q, %v", format, got, err)
			}
		}
	})
	t.Run("dữ liệu gắn đuôi bị loại bỏ", func(t *testing.T) {
		tail := []byte("<script>noi-dung-la</script>")
		_, data, err := Accept(bytes.NewReader(append(picture(t, "png"), tail...)), 1<<20, 1000)
		if err != nil || bytes.Contains(data, tail) {
			t.Errorf("Muốn mã hóa lại để bỏ phần gắn thêm, nhận err=%v", err)
		}
	})
	t.Run("loại không được nhận", func(t *testing.T) {
		for name, data := range map[string][]byte{"HTML": []byte("<html></html>"), "GIF": picture(t, "gif"), "PNG cụt": picture(t, "png")[:40], "rỗng": nil} {
			if _, out, err := Accept(bytes.NewReader(data), 1<<20, 1000); !errors.Is(err, ErrType) || len(out) != 0 {
				t.Errorf("%s: muốn ErrType, nhận %v", name, err)
			}
		}
	})
	t.Run("quá nhiều điểm ảnh hoặc quá nhiều byte", func(t *testing.T) {
		if _, _, err := Accept(bytes.NewReader(header(20000, 20000)), 1<<20, 20_000_000); !errors.Is(err, ErrTooBig) {
			t.Errorf("Ảnh khai 20000x20000: muốn ErrTooBig trước khi giải mã, nhận %v", err)
		}
		if _, _, err := Accept(bytes.NewReader(picture(t, "png")), 1<<20, 79); !errors.Is(err, ErrTooBig) {
			t.Errorf("10x8 với trần 79 điểm: muốn ErrTooBig, nhận %v", err)
		}
		c := &counter{}
		if _, _, err := Accept(c, 1000, 1000); !errors.Is(err, ErrTooBig) || c.n > 64<<10 {
			t.Errorf("Muốn ErrTooBig và chỉ đọc quanh 1000 byte, nhận %v sau %d byte", err, c.n)
		}
	})
}
