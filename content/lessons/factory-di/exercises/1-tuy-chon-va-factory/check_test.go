package exercise

import "testing"

func TestCreation(t *testing.T) {
	t.Run("mặc định 120 phút và có âm thanh", func(t *testing.T) {
		r, err := NewReminder(&LogSender{})
		if err != nil || r == nil {
			t.Fatalf("Muốn tạo được, nhận lỗi: %v", err)
		}
		if r.Lead() != 120 || !r.Sound() {
			t.Errorf("Muốn lead=120, sound=true, nhận lead=%d, sound=%v", r.Lead(), r.Sound())
		}
	})
	t.Run("option không dính sang reminder khác", func(t *testing.T) {
		a, errA := NewReminder(&LogSender{}, WithLead(30), Silent())
		b, errB := NewReminder(&LogSender{})
		if errA != nil || errB != nil {
			t.Fatalf("Lỗi không mong đợi: %v, %v", errA, errB)
		}
		if a.Lead() != 30 || a.Sound() {
			t.Errorf("A: muốn lead=30, sound=false, nhận lead=%d, sound=%v", a.Lead(), a.Sound())
		}
		if b.Lead() != 120 || !b.Sound() {
			t.Errorf("B phải dùng mặc định, nhận lead=%d, sound=%v. Đừng dùng chung một giá trị mặc định.", b.Lead(), b.Sound())
		}
	})
	t.Run("cấu hình sai thì không tạo", func(t *testing.T) {
		if r, err := NewReminder(nil); err == nil || r != nil {
			t.Error("sender nil: muốn lỗi và reminder nil")
		}
		if r, err := NewReminder(&LogSender{}, WithLead(0)); err == nil || r != nil {
			t.Error("lead=0: muốn lỗi và reminder nil")
		}
	})
	t.Run("production cần khóa", func(t *testing.T) {
		if s, err := NewSender("production", ""); err == nil || s != nil {
			t.Error("production không khóa: muốn lỗi và sender nil")
		}
		s, err := NewSender("production", "k1")
		if sms, ok := s.(*SMSSender); err != nil || !ok || sms.Key != "k1" {
			t.Errorf("production có khóa: muốn *SMSSender mang khóa k1, nhận %T (lỗi: %v)", s, err)
		}
	})
	t.Run("staging và dev không gửi thật", func(t *testing.T) {
		for _, env := range []string{"staging", "dev"} {
			s, err := NewSender(env, "k1")
			if _, ok := s.(*LogSender); err != nil || !ok {
				t.Errorf("%s: muốn *LogSender, nhận %T (lỗi: %v)", env, s, err)
			}
		}
	})
	t.Run("môi trường lạ bị từ chối", func(t *testing.T) {
		for _, env := range []string{"", "prodution", "test2"} {
			if s, err := NewSender(env, "k1"); err == nil || s != nil {
				t.Errorf("env=%q: muốn lỗi và sender nil, nhận %T", env, s)
			}
		}
	})
}
