package exercise

import (
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

var (
	ErrNotAllowed = errors.New("đường dẫn không được phép")
	ErrTooBig     = errors.New("file quá lớn")
)

// ReadReport đang so tiền tố. Hãy sửa.
func ReadReport(base string, ownerID int, name string, max int) ([]byte, error) {
	dir := filepath.Join(base, strconv.Itoa(ownerID))
	full := filepath.Join(dir, name)
	if !strings.HasPrefix(full, dir) {
		return nil, ErrNotAllowed
	}
	return os.ReadFile(full)
}
