package exercise

import (
	"errors"
	"testing"
	"time"
)

var down = errors.New("timeout")

func setup() (*Breaker, *time.Time) {
	now := time.Date(2026, 1, 4, 20, 0, 0, 0, time.UTC)
	b := New(Config{Window: 10, MinCalls: 4, Threshold: 0.5, OpenFor: 30 * time.Second, Trials: 2,
		Now: func() time.Time { return now }})
	return b, &now
}

func call(b *Breaker, result error) (ran bool, err error) {
	err = b.Do(func() error { ran = true; return result })
	return ran, err
}

func trip(b *Breaker) {
	for range 4 {
		call(b, down)
	}
}

func isOpen(b *Breaker) bool {
	ran, err := call(b, nil)
	return !ran && errors.Is(err, ErrOpen)
}

func TestBreaker(t *testing.T) {
	t.Run("chưa đủ số mẫu thì chưa mở, đủ và quá ngưỡng thì mở", func(t *testing.T) {
		b, _ := setup()
		for i := range 3 {
			if ran, _ := call(b, down); !ran {
				t.Fatalf("Mới %d lỗi, chưa đủ MinCalls = 4, vẫn phải gọi", i)
			}
		}
		call(b, down)
		if !isOpen(b) {
			t.Fatal("4 trên 4 lần lỗi: breaker phải mở, trả ErrOpen và không chạy fn")
		}
	})
	t.Run("tính theo tỉ lệ, một lần thành công không xóa sổ", func(t *testing.T) {
		b, _ := setup()
		call(b, nil)
		call(b, down)
		call(b, nil)
		call(b, down) // 2 lỗi trên 4 = 50%
		if !isOpen(b) {
			t.Fatal("2 lỗi trên 4 lần là 50%, bằng ngưỡng: phải mở. Đếm lỗi liên tiếp là không đủ")
		}
	})
	t.Run("lời từ chối nghiệp vụ không tính là lỗi", func(t *testing.T) {
		b, _ := setup()
		for range 8 {
			if _, err := call(b, ErrRejected); !errors.Is(err, ErrRejected) {
				t.Fatalf("ErrRejected phải được trả nguyên cho người gọi, nhận %v", err)
			}
		}
		if isOpen(b) {
			t.Fatal("Thẻ sai không có nghĩa là cổng hỏng, breaker không được mở")
		}
	})
	t.Run("half-open chỉ cho đúng số lời thử, đạt hết thì đóng", func(t *testing.T) {
		b, now := setup()
		trip(b)
		*now = now.Add(29 * time.Second)
		if !isOpen(b) {
			t.Fatal("Chưa đủ 30 giây thì vẫn phải mở")
		}
		*now = now.Add(time.Second)
		started, release := make(chan struct{}, 2), make(chan struct{})
		done := make(chan struct{}, 2)
		for range 2 {
			go func() {
				b.Do(func() error { started <- struct{}{}; <-release; return nil })
				done <- struct{}{}
			}()
		}
		for range 2 {
			select {
			case <-started:
			case <-time.After(500 * time.Millisecond):
				t.Fatal("Hết thời gian mở, 2 lời thử phải cùng được chạy. Đừng giữ mutex khi chạy fn")
			}
		}
		if !isOpen(b) {
			t.Fatal("Đang có đủ 2 lời thử, lời thứ 3 phải nhận ErrOpen")
		}
		close(release)
		<-done
		<-done
		for range 3 {
			if ran, _ := call(b, nil); !ran {
				t.Fatal("2 lời thử đều đạt thì breaker phải đóng lại")
			}
		}
	})
	t.Run("một lời thử lỗi thì mở lại đủ một khoảng nữa", func(t *testing.T) {
		b, now := setup()
		trip(b)
		*now = now.Add(30 * time.Second)
		if ran, _ := call(b, down); !ran {
			t.Fatal("Sau 30 giây phải cho một lời thử đi qua")
		}
		*now = now.Add(29 * time.Second)
		if !isOpen(b) {
			t.Fatal("Lời thử lỗi thì mở lại, tính 30 giây từ lúc mở lại")
		}
	})
	t.Run("lời gọi cũ về muộn không được tính", func(t *testing.T) {
		b, now := setup()
		b.Do(func() error {
			trip(b) // breaker mở trong lúc lời này còn đang chạy
			*now = now.Add(30 * time.Second)
			call(b, nil) // lời thử thứ nhất của half-open, đạt
			return down  // lời cũ bây giờ mới báo lỗi
		})
		if ran, _ := call(b, nil); !ran {
			t.Fatal("Lời gọi bắt đầu lúc breaker còn đóng đã làm mở lại half-open. Bỏ qua kết quả của thế hệ cũ")
		}
	})
}
