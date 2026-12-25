package exercise

import (
	"archive/zip"
	"bytes"
	"errors"
	"io/fs"
	"strings"
	"testing"
)

type entry struct {
	name, body string
	mode       fs.FileMode
}

func build(t *testing.T, entries ...entry) []byte {
	t.Helper()
	var b bytes.Buffer
	w := zip.NewWriter(&b)
	for _, e := range entries {
		h := &zip.FileHeader{Name: e.name, Method: zip.Deflate}
		if e.mode != 0 {
			h.SetMode(e.mode)
		}
		f, err := w.CreateHeader(h)
		if err != nil {
			t.Fatal(err)
		}
		if !strings.HasSuffix(e.name, "/") {
			f.Write([]byte(e.body))
		}
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

func TestExtract(t *testing.T) {
	t.Run("zip bình thường giải được", func(t *testing.T) {
		got, err := Extract(build(t, entry{name: "anh/"}, entry{name: "anh/a..b.txt", body: "12345"}, entry{name: "ghi-chú.txt", body: "67890"}), 2, 10)
		if err != nil || len(got) != 2 || string(got["anh/a..b.txt"]) != "12345" || string(got["ghi-chú.txt"]) != "67890" {
			t.Errorf("Muốn 2 file, nhận %v, %v", got, err)
		}
	})
	t.Run("tên đi ra ngoài và symlink bị từ chối", func(t *testing.T) {
		bad := []entry{{name: "../x.txt"}, {name: "a/../../x.txt"}, {name: "/etc/x"}, {name: `..\x.txt`}, {name: "lien-ket", body: "/etc/passwd", mode: fs.ModeSymlink | 0o777}}
		for _, e := range bad {
			got, err := Extract(build(t, entry{name: "ok.txt", body: "1"}, e), 10, 100)
			if !errors.Is(err, ErrEntry) || got != nil {
				t.Errorf("%q: muốn ErrEntry và map nil, nhận %v, %v", e.name, err, got)
			}
		}
		if _, err := Extract(build(t, entry{name: "a", body: "1"}, entry{name: "a", body: "2"}), 10, 100); !errors.Is(err, ErrEntry) {
			t.Errorf("Hai file trùng tên: muốn ErrEntry, nhận %v", err)
		}
	})
	t.Run("trần tổng dung lượng và số file", func(t *testing.T) {
		big := strings.Repeat("0", 600)
		data := build(t, entry{name: "a", body: big}, entry{name: "b", body: big})
		if _, err := Extract(data, 10, 1000); !errors.Is(err, ErrTooBig) {
			t.Errorf("Hai file 600 byte, trần 1000: muốn ErrTooBig, nhận %v. Trần là cho tổng.", err)
		}
		if _, err := Extract(build(t, entry{name: "bom", body: strings.Repeat("0", 5<<20)}), 10, 1000); !errors.Is(err, ErrTooBig) {
			t.Errorf("File bung ra 5 MB: muốn ErrTooBig, nhận %v", err)
		}
		if _, err := Extract(build(t, entry{name: "a"}, entry{name: "b"}, entry{name: "c"}), 2, 100); !errors.Is(err, ErrTooBig) {
			t.Errorf("3 file với trần 2: muốn ErrTooBig, nhận %v", err)
		}
	})
	t.Run("dữ liệu không phải zip", func(t *testing.T) {
		if _, err := Extract([]byte("khong phai zip"), 1, 1); !errors.Is(err, ErrZip) {
			t.Errorf("Muốn ErrZip, nhận %v", err)
		}
	})
}
