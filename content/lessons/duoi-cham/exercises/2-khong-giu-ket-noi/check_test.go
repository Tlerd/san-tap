package exercise

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"
)

type store struct {
	mu       sync.Mutex
	open     int
	next     int
	receipts map[int]string
	fail     error
}

func newStore() *store { return &store{receipts: map[int]string{}} }

type tx struct{ s *store }

func (s *store) InTx(fn func(Tx) error) error {
	s.mu.Lock()
	s.open++
	s.mu.Unlock()
	defer func() { s.mu.Lock(); s.open--; s.mu.Unlock() }()
	return fn(tx{s})
}

func (t tx) Insert(int) (int, error) {
	t.s.mu.Lock()
	defer t.s.mu.Unlock()
	if t.s.fail != nil {
		return 0, t.s.fail
	}
	t.s.next++
	t.s.receipts[t.s.next] = "pending"
	return t.s.next, nil
}

func (t tx) SetReceipt(id int, r string) {
	t.s.mu.Lock()
	defer t.s.mu.Unlock()
	t.s.receipts[id] = r
}

func (s *store) snapshot(id int) (open int, receipt string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.open, s.receipts[id]
}

type partner func(ctx context.Context, id int) (string, error)

func (p partner) Issue(ctx context.Context, id int) (string, error) { return p(ctx, id) }

func TestBook(t *testing.T) {
	bg := context.Background()

	t.Run("thành công thì ghi phiếu thu", func(t *testing.T) {
		st := newStore()
		s := New(st, partner(func(context.Context, int) (string, error) { return "PT-1", nil }), time.Second, 2)
		id, err := s.Book(bg, 3)
		if _, r := st.snapshot(id); err != nil || r != "PT-1" {
			t.Errorf("Muốn phiếu thu PT-1 và không lỗi. Nhận %q, %v", r, err)
		}
	})

	t.Run("không có transaction nào mở khi chờ đối tác", func(t *testing.T) {
		st := newStore()
		s := New(st, partner(func(_ context.Context, id int) (string, error) {
			open, r := st.snapshot(id)
			if open != 0 {
				t.Errorf("Đang có %d transaction mở lúc gọi đối tác: kết nối bị giữ suốt thời gian mạng", open)
			}
			if r != "pending" {
				t.Errorf("Booking phải được ghi trước khi gọi, nhận trạng thái %q", r)
			}
			return "PT", nil
		}), time.Second, 2)
		_, _ = s.Book(bg, 3)
	})

	t.Run("đối tác treo thì booking vẫn thành công đúng hạn", func(t *testing.T) {
		st := newStore()
		hang := partner(func(ctx context.Context, _ int) (string, error) {
			select {
			case <-ctx.Done():
				return "", ctx.Err()
			case <-time.After(700 * time.Millisecond):
				return "quá muộn", nil
			}
		})
		s := New(st, hang, 30*time.Millisecond, 2)
		id, err := s.Book(bg, 3)
		if _, r := st.snapshot(id); err != nil || id == 0 || r != "pending" {
			t.Errorf("Muốn booking thành công, phiếu thu pending. Nhận id %d, %q, %v. Đặt hạn cho lời gọi và đừng để nó làm hỏng booking", id, r, err)
		}
	})

	t.Run("hết chỗ thì không chờ, để pending", func(t *testing.T) {
		st := newStore()
		entered := make(chan struct{}, 10)
		release := make(chan struct{})
		s := New(st, partner(func(context.Context, int) (string, error) {
			entered <- struct{}{}
			<-release
			return "PT", nil
		}), time.Second, 1)
		first := make(chan struct{})
		go func() { _, _ = s.Book(bg, 3); close(first) }()
		select {
		case <-entered:
		case <-time.After(500 * time.Millisecond):
			t.Fatal("Lời gọi đầu tiên chưa tới đối tác")
		}
		second := make(chan int, 1)
		go func() { id, _ := s.Book(bg, 5); second <- id }()
		select {
		case id := <-second:
			if _, r := st.snapshot(id); r != "pending" {
				t.Errorf("Lượt không có chỗ phải để pending, nhận %q", r)
			}
		case <-time.After(300 * time.Millisecond):
			t.Error("Lượt thứ hai đứng chờ đối tác dù maxCalls = 1. Thử lấy chỗ bằng select có default")
		}
		close(release)
		<-first
	})

	t.Run("insert lỗi thì không gọi đối tác", func(t *testing.T) {
		st := newStore()
		st.fail = errors.New("khung giờ đã có người đặt")
		s := New(st, partner(func(context.Context, int) (string, error) {
			t.Error("Không được gọi đối tác khi booking chưa ghi được")
			return "", nil
		}), time.Second, 1)
		if _, err := s.Book(bg, 3); !errors.Is(err, st.fail) {
			t.Errorf("Muốn trả lỗi của Insert, nhận %v", err)
		}
	})
}
