package exercise

import (
	"bytes"
	"crypto/rand"
	"errors"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"strings"
)

var (
	ErrType   = errors.New("loại file không được nhận")
	ErrTooBig = errors.New("file quá lớn")
)

func Accept(r io.Reader, maxBytes int64, maxPixels int) (string, []byte, error) {
	data, err := io.ReadAll(io.LimitReader(r, maxBytes+1))
	if err != nil {
		return "", nil, err
	}
	if int64(len(data)) > maxBytes {
		return "", nil, ErrTooBig
	}
	cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || format != "png" && format != "jpeg" {
		return "", nil, ErrType
	}
	if cfg.Width > maxPixels/max(cfg.Height, 1) {
		return "", nil, ErrTooBig
	}
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return "", nil, ErrType
	}
	var out bytes.Buffer
	ext := ".png"
	if format == "png" {
		err = png.Encode(&out, img)
	} else {
		ext = ".jpg"
		err = jpeg.Encode(&out, img, nil)
	}
	if err != nil {
		return "", nil, err
	}
	return strings.ToLower(rand.Text()) + ext, out.Bytes(), nil
}
