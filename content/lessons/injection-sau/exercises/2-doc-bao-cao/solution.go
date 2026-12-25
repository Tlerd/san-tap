package exercise

import (
	"errors"
	"io"
	"os"
	"path/filepath"
	"strconv"
)

var (
	ErrNotAllowed = errors.New("đường dẫn không được phép")
	ErrTooBig     = errors.New("file quá lớn")
)

func ReadReport(base string, ownerID int, name string, max int) ([]byte, error) {
	if !filepath.IsLocal(name) {
		return nil, ErrNotAllowed
	}
	f, err := os.OpenInRoot(filepath.Join(base, strconv.Itoa(ownerID)), name)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, int64(max)+1))
	if err != nil {
		return nil, err
	}
	if len(data) > max {
		return nil, ErrTooBig
	}
	return data, nil
}
