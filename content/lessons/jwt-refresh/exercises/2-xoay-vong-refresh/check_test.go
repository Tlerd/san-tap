package exercise

import (
	"errors"
	"os"
	"strings"
	"sync"
	"testing"
	"time"
)

func store() (*Store, *time.Time) {
	now := time.Unix(1_800_000_000, 0)
	return &Store{Now: func() time.Time { return now }, TTL: time.Hour}, &now
}

func rotate(t *testing.T, s *Store, tok string) string {
	t.Helper()
	_, next, err := s.Rotate(tok)
	if err != nil {
		t.Fatalf("Rotate hợp lệ phải được, nhận %v", err)
	}
	return next
}

func TestRotate(t *testing.T) {
	t.Run("mỗi lần làm mới đổi sang token khác", func(t *testing.T) {
		s, _ := store()
		a := s.Issue(7)
		id, b, err := s.Rotate(a)
		if err != nil || id != 7 || b == a || b == "" {
			t.Fatalf("muốn user 7 và token mới, nhận %d, %q, %v", id, b, err)
		}
		rotate(t, s, b)
	})

	t.Run("dùng lại token cũ thu hồi cả dòng nhưng không đụng dòng khác", func(t *testing.T) {
		s, _ := store()
		a, other := s.Issue(7), s.Issue(7)
		b := rotate(t, s, a)
		c := rotate(t, s, b)
		if _, _, err := s.Rotate(a); !errors.Is(err, ErrGrant) {
			t.Errorf("dùng lại token cũ: muốn ErrGrant, nhận %v", err)
		}
		if _, _, err := s.Rotate(c); !errors.Is(err, ErrGrant) {
			t.Errorf("sau khi phát hiện dùng lại, token mới nhất cũng phải chết, nhận %v", err)
		}
		rotate(t, s, other)
	})

	t.Run("token lạ và hết hạn bị từ chối", func(t *testing.T) {
		s, now := store()
		a := s.Issue(7)
		if _, _, err := s.Rotate("khong-co"); !errors.Is(err, ErrGrant) {
			t.Errorf("token lạ: muốn ErrGrant, nhận %v", err)
		}
		*now = now.Add(time.Hour)
		if _, _, err := s.Rotate(a); !errors.Is(err, ErrGrant) {
			t.Errorf("quá TTL: muốn ErrGrant, nhận %v", err)
		}
	})

	t.Run("không lưu token chữ rõ", func(t *testing.T) {
		src, err := os.ReadFile("refresh.go")
		if err != nil {
			t.Fatal(err)
		}
		s, _ := store()
		a := s.Issue(7)
		if _, ok := s.Tokens[a]; ok || !strings.Contains(string(src), "sha256") {
			t.Error("khóa của Tokens phải là SHA-256 của token")
		}
	})

	t.Run("50 lần gọi cùng một token chỉ một bên thắng", func(t *testing.T) {
		s, _ := store()
		a := s.Issue(7)
		var wg sync.WaitGroup
		var mu sync.Mutex
		ok := 0
		for range 50 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				if _, _, err := s.Rotate(a); err == nil {
					mu.Lock()
					ok++
					mu.Unlock()
				}
			}()
		}
		wg.Wait()
		if ok != 1 {
			t.Errorf("muốn đúng 1 lần thành công, có %d", ok)
		}
	})
}
