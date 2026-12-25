package exercise

import (
	"archive/zip"
	"bytes"
	"errors"
	"io"
	"io/fs"
	"strings"
)

var (
	ErrZip    = errors.New("zip hỏng")
	ErrEntry  = errors.New("mục trong zip không được phép")
	ErrTooBig = errors.New("nội dung quá lớn")
)

func Extract(data []byte, maxFiles int, maxBytes int64) (map[string][]byte, error) {
	z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, ErrZip
	}
	out := map[string][]byte{}
	left := maxBytes
	for _, f := range z.File {
		if f.Mode().IsDir() {
			continue
		}
		if _, dup := out[f.Name]; dup || !fs.ValidPath(f.Name) || strings.Contains(f.Name, `\`) || !f.Mode().IsRegular() {
			return nil, ErrEntry
		}
		if len(out) >= maxFiles {
			return nil, ErrTooBig
		}
		rc, err := f.Open()
		if err != nil {
			return nil, ErrZip
		}
		body, err := io.ReadAll(io.LimitReader(rc, left+1))
		rc.Close()
		if err != nil {
			return nil, ErrZip
		}
		if int64(len(body)) > left {
			return nil, ErrTooBig
		}
		left -= int64(len(body))
		out[f.Name] = body
	}
	return out, nil
}
