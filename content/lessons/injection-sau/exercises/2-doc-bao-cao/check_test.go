package exercise

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"testing"
)

func setup(t *testing.T) string {
	t.Helper()
	base := t.TempDir()
	for name, body := range map[string]string{
		"12/thang-12.csv":       "cua-12",
		"12/2026/thang-11.csv":  "thang-11",
		"12/bao-cao..cuoi.csv":  "cuoi",
		"12/lon.csv":            "0123456789",
		"13/thang-12.csv":       "bi-mat-13",
		"120/thang-12.csv":      "bi-mat-120",
	} {
		p := filepath.Join(base, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(p), 0o700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(body), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	return base
}

func TestReadReport(t *testing.T) {
	base := setup(t)
	t.Run("đọc được file của mình, kể cả thư mục con và tên có hai chấm", func(t *testing.T) {
		for name, want := range map[string]string{"thang-12.csv": "cua-12", "2026/thang-11.csv": "thang-11", "bao-cao..cuoi.csv": "cuoi"} {
			got, err := ReadReport(base, 12, name, 100)
			if err != nil || string(got) != want {
				t.Errorf("%s: muốn %q, nhận %q, %v", name, want, got, err)
			}
		}
	})
	t.Run("không sang được thư mục khác", func(t *testing.T) {
		for _, name := range []string{"../13/thang-12.csv", "../120/thang-12.csv", "2026/../../13/thang-12.csv", "", filepath.Join(base, "13", "thang-12.csv")} {
			got, err := ReadReport(base, 12, name, 100)
			if !errors.Is(err, ErrNotAllowed) {
				t.Errorf("name=%q: muốn ErrNotAllowed, nhận %q, %v. So tiền tố chuỗi không phải là kiểm thư mục.", name, got, err)
			}
		}
	})
	t.Run("file không có và file quá lớn", func(t *testing.T) {
		if _, err := ReadReport(base, 12, "khong-co.csv", 100); !errors.Is(err, fs.ErrNotExist) {
			t.Errorf("Muốn fs.ErrNotExist, nhận %v", err)
		}
		if _, err := ReadReport(base, 12, "lon.csv", 9); !errors.Is(err, ErrTooBig) {
			t.Errorf("10 byte với max 9: muốn ErrTooBig, nhận %v", err)
		}
		if got, err := ReadReport(base, 12, "lon.csv", 10); err != nil || len(got) != 10 {
			t.Errorf("Đúng bằng max: muốn 10 byte, nhận %d byte, %v", len(got), err)
		}
	})
	if os.Symlink(filepath.Join("..", "13", "thang-12.csv"), filepath.Join(base, "12", "tat.csv")) == nil {
		t.Run("symlink trỏ ra ngoài bị chặn", func(t *testing.T) {
			if got, err := ReadReport(base, 12, "tat.csv", 100); err == nil {
				t.Errorf("Muốn lỗi, nhận %q. Kiểm trên chữ không thấy symlink.", got)
			}
		})
	}
}
