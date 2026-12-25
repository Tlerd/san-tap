package exercise

import (
	"errors"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
)

var (
	ErrType   = errors.New("loại file không được nhận")
	ErrTooBig = errors.New("file quá lớn")
)

// Accept đang lưu nguyên xi. Hãy sửa.
func Accept(r io.Reader, maxBytes int64, maxPixels int) (string, []byte, error) {
	data, err := io.ReadAll(r)
	if err != nil {
		return "", nil, err
	}
	_ = image.Decode
	return "upload.png", data, nil
}
