package exercise

import (
	"errors"
	"slices"
	"strings"
	"testing"
)

// endless sinh dữ liệu mãi, và đếm số byte đã bị đọc.
type endless struct{ read int }

func (e *endless) Read(p []byte) (int, error) {
	if e.read > 100_000 {
		return 0, errors.New("đã đọc quá xa")
	}
	for i := range p {
		p[i] = 'a'
	}
	e.read += len(p)
	return len(p), nil
}

type broken struct{}

func (broken) Read([]byte) (int, error) { return 0, errors.New("mất kết nối") }

var good = []string{"ua", "ip", "tls"}

func loaded(t *testing.T) *Store {
	t.Helper()
	s := NewStore(64, 3)
	if err := s.Load(strings.NewReader("ua\nip\n\ntls\n")); err != nil {
		t.Fatalf("File hợp lệ đúng 3 feature phải nạp được, nhận: %v", err)
	}
	return s
}

func keeps(t *testing.T, s *Store) {
	t.Helper()
	if !slices.Equal(s.Features(), good) {
		t.Errorf("Phải giữ bản tốt %v, đang là %d feature: %.80v", good, len(s.Features()), s.Features())
	}
}

func TestLoad(t *testing.T) {
	t.Run("file hợp lệ được nạp và bỏ dòng trống", func(t *testing.T) {
		keeps(t, loaded(t))
	})
	bad := []struct {
		name, data string
		want       error
	}{
		{"quá nhiều feature thì giữ bản cũ", "a\nb\nc\nd\n", ErrTooMany},
		{"dòng trùng thì giữ bản cũ", "ua\nua\n", ErrDuplicate},
		{"file rỗng thì giữ bản cũ", "\n\n", ErrEmpty},
		{"file dài hơn trần thì giữ bản cũ", strings.Repeat("x", 65), ErrTooBig},
	}
	for _, c := range bad {
		t.Run(c.name, func(t *testing.T) {
			s := loaded(t)
			if err := s.Load(strings.NewReader(c.data)); !errors.Is(err, c.want) {
				t.Errorf("Muốn %v, nhận %v", c.want, err)
			}
			keeps(t, s)
		})
	}
	t.Run("nguồn dài vô tận không được đọc hết vào bộ nhớ", func(t *testing.T) {
		s := loaded(t)
		e := &endless{}
		if err := s.Load(e); !errors.Is(err, ErrTooBig) {
			t.Errorf("Muốn ErrTooBig sau khi đọc quá trần, nhận %v. Hãy giới hạn số byte đọc", err)
		}
		if e.read > 10_000 {
			t.Errorf("Trần là 64 byte nhưng đã đọc %d byte", e.read)
		}
		keeps(t, s)
	})
	t.Run("lỗi đọc thì trả lỗi và giữ bản cũ", func(t *testing.T) {
		s := loaded(t)
		if err := s.Load(broken{}); err == nil {
			t.Error("Đọc hỏng phải trả lỗi")
		}
		keeps(t, s)
	})
}
