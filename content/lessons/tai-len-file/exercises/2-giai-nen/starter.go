package exercise

import (
	"archive/zip"
	"bytes"
	"errors"
	"io"
)

var (
	ErrZip    = errors.New("zip hỏng")
	ErrEntry  = errors.New("mục trong zip không được phép")
	ErrTooBig = errors.New("nội dung quá lớn")
)

// Extract đang tin mọi thứ trong zip. Hãy sửa.
func Extract(data []byte, maxFiles int, maxBytes int64) (map[string][]byte, error) {
	z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, ErrZip
	}
	out := map[string][]byte{}
	for _, f := range z.File {
		rc, err := f.Open()
		if err != nil {
			return nil, ErrZip
		}
		body, _ := io.ReadAll(rc)
		rc.Close()
		out[f.Name] = body
	}
	return out, nil
}
