package exercise

import (
	"errors"
	"fmt"
	"testing"
	"time"
)

const ms = time.Millisecond

type sim struct {
	now time.Time
	log string
}

func (s *sim) clock() time.Time { return s.now }

func (s *sim) step(name string, cap, p99, takes time.Duration, optional bool, err error) Step {
	return Step{Name: name, Cap: cap, P99: p99, Optional: optional, Call: func(timeout time.Duration) error {
		s.log += fmt.Sprintf("%s=%d ", name, timeout/ms)
		s.now = s.now.Add(min(takes, timeout))
		return err
	}}
}

func TestRun(t *testing.T) {
	start := time.Date(2026, 1, 4, 20, 0, 0, 0, time.UTC)
	deadline := start.Add(3000 * ms)

	t.Run("chừa thời gian cho các bước sau", func(t *testing.T) {
		s := &sim{now: start}
		err := Run(s.clock, deadline, []Step{
			s.step("gia", 2000*ms, 300*ms, 100*ms, false, nil),
			s.step("giu", 2000*ms, 500*ms, 400*ms, false, nil),
			s.step("tra", 5000*ms, 1500*ms, 900*ms, false, nil),
		})
		// gia: min(2000, 3000-2000)=1000; giu: min(2000, 2900-1500)=1400; tra: min(5000, 2500)=2500
		if err != nil || s.log != "gia=1000 giu=1400 tra=2500 " {
			t.Fatalf("Muốn timeout gia=1000 giu=1400 tra=2500, nhận %q, lỗi %v", s.log, err)
		}
	})
	t.Run("hết ngân sách thì không gọi bước bắt buộc", func(t *testing.T) {
		s := &sim{now: start}
		err := Run(s.clock, deadline, []Step{
			s.step("gia", 3000*ms, 300*ms, 2000*ms, false, nil),
			s.step("tra", 3000*ms, 1500*ms, 900*ms, false, nil),
		})
		// gia: min(3000, 1500)=1500, sau đó còn 1500, vừa đủ cho tra
		if err != nil || s.log != "gia=1500 tra=1500 " {
			t.Fatalf("Muốn gia bị cắt ở 1500 để tra còn đủ 1500, nhận %q, lỗi %v", s.log, err)
		}
		s = &sim{now: start.Add(2000 * ms)}
		err = Run(s.clock, deadline, []Step{s.step("tra", 3000*ms, 1500*ms, 900*ms, false, nil)})
		if !errors.Is(err, ErrNoBudget) || s.log != "" {
			t.Fatalf("Còn 1000ms mà bước cần 1500ms: muốn ErrNoBudget và không gọi, nhận %v, đã gọi %q", err, s.log)
		}
	})
	t.Run("bước phụ bị bỏ khi thiếu thời gian và không được giữ chỗ trước", func(t *testing.T) {
		s := &sim{now: start}
		err := Run(s.clock, deadline, []Step{
			s.step("gia", 3000*ms, 300*ms, 1400*ms, false, nil),
			s.step("goiy", 500*ms, 400*ms, 300*ms, true, nil),
			s.step("tra", 3000*ms, 1500*ms, 900*ms, false, nil),
		})
		// gia: 3000-1500=1500; còn 1600, goiy: min(500, 100) < 400 nên bỏ
		if err != nil || s.log != "gia=1500 tra=1600 " {
			t.Fatalf("Muốn bỏ goiy và vẫn thanh toán, nhận %q, lỗi %v", s.log, err)
		}
	})
	t.Run("bước phụ lỗi không làm hỏng checkout", func(t *testing.T) {
		s := &sim{now: start}
		err := Run(s.clock, deadline, []Step{
			s.step("goiy", 200*ms, 100*ms, 200*ms, true, errors.New("treo")),
			s.step("tra", 3000*ms, 1500*ms, 900*ms, false, nil),
		})
		if err != nil || s.log != "goiy=200 tra=2800 " {
			t.Fatalf("Gợi ý lỗi thì vẫn thanh toán: muốn goiy=200 tra=2800, nhận %q, lỗi %v", s.log, err)
		}
	})
	t.Run("lỗi ở bước bắt buộc thì dừng", func(t *testing.T) {
		s := &sim{now: start}
		boom := errors.New("sân đã có người")
		err := Run(s.clock, deadline, []Step{
			s.step("giu", 1000*ms, 100*ms, 100*ms, false, boom),
			s.step("tra", 3000*ms, 500*ms, 100*ms, false, nil),
		})
		if !errors.Is(err, boom) || s.log != "giu=1000 " {
			t.Fatalf("Giữ chỗ lỗi thì không được thanh toán: nhận lỗi %v, đã gọi %q", err, s.log)
		}
	})
}
