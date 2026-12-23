package exercise

import (
	"errors"
	"sync"
	"testing"
	"time"
)

const ttl = 30 * time.Second

func setup() (*Store, *time.Time) {
	now := time.Unix(1_800_000_000, 0)
	return NewStore(func() time.Time { return now }), &now
}

func TestLease(t *testing.T) {
	t.Run("đang có người giữ thì không cấp", func(t *testing.T) {
		s, now := setup()
		if _, ok := s.Claim("A", ttl); !ok {
			t.Fatal("Lúc đầu phải cấp được")
		}
		*now = now.Add(ttl - time.Second)
		if _, ok := s.Claim("B", ttl); ok {
			t.Error("Lease của A còn 1 giây, B không được nhận")
		}
	})
	t.Run("hết hạn thì cấp token lớn hơn", func(t *testing.T) {
		s, now := setup()
		a, _ := s.Claim("A", ttl)
		*now = now.Add(ttl)
		b, ok := s.Claim("B", ttl)
		if !ok || b <= a {
			t.Errorf("Đúng lúc hết hạn: muốn cấp token > %d, nhận %d, %v", a, b, ok)
		}
	})
	t.Run("gia hạn giữ được lease, quá hạn thì không gia hạn được", func(t *testing.T) {
		s, now := setup()
		a, _ := s.Claim("A", ttl)
		*now = now.Add(20 * time.Second)
		if err := s.Renew(a, ttl); err != nil {
			t.Fatalf("Gia hạn khi còn hạn phải được, nhận %v", err)
		}
		*now = now.Add(20 * time.Second)
		if _, ok := s.Claim("B", ttl); ok {
			t.Error("A vừa gia hạn, B không được nhận")
		}
		*now = now.Add(ttl)
		if err := s.Renew(a, ttl); !errors.Is(err, ErrStale) {
			t.Errorf("Gia hạn sau khi quá hạn: muốn ErrStale, nhận %v", err)
		}
	})
	t.Run("zombie ghi sau khi người khác nhận lease bị từ chối trọn lô", func(t *testing.T) {
		s, now := setup()
		a, _ := s.Claim("A", ttl)
		*now = now.Add(45 * time.Second)
		b, _ := s.Claim("B", ttl)
		if err := s.Write(a, []int{1, 2, 3}); !errors.Is(err, ErrStale) {
			t.Errorf("B chưa ghi gì nhưng đã giữ lease: A phải nhận ErrStale, nhận %v", err)
		}
		if len(s.invoices) != 0 {
			t.Errorf("Lô bị từ chối không được ghi dòng nào, có %d dòng", len(s.invoices))
		}
		if err := s.Write(b, []int{1, 2, 3}); err != nil || len(s.invoices) != 3 {
			t.Errorf("B phải ghi được 3 dòng, nhận %v, %d dòng", err, len(s.invoices))
		}
		if err := s.Renew(a, ttl); !errors.Is(err, ErrStale) {
			t.Errorf("A gia hạn token cũ: muốn ErrStale, nhận %v", err)
		}
	})
	t.Run("ghi lại một đơn không đè hóa đơn cũ", func(t *testing.T) {
		s, now := setup()
		a, _ := s.Claim("A", ttl)
		_ = s.Write(a, []int{1})
		*now = now.Add(ttl)
		b, _ := s.Claim("B", ttl)
		_ = s.Write(b, []int{1, 2})
		if s.invoices[1] != a || s.invoices[2] != b {
			t.Errorf("Đơn 1 giữ hóa đơn của token %d, đơn 2 của token %d. Nhận %v", a, b, s.invoices)
		}
	})
	t.Run("nhiều worker cùng xin chỉ một người được", func(t *testing.T) {
		s, _ := setup()
		var wg sync.WaitGroup
		var mu sync.Mutex
		won := 0
		for range 200 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				if _, ok := s.Claim("w", ttl); ok {
					mu.Lock()
					won++
					mu.Unlock()
				}
			}()
		}
		wg.Wait()
		if won != 1 {
			t.Errorf("Muốn 1 người thắng, có %d", won)
		}
	})
}
