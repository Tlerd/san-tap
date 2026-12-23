package exercise

import (
	"errors"
	"slices"
	"testing"
	"time"
)

type cmd struct {
	name    string
	log     *[]string
	doErr   error
	undoErr *error
}

func (c cmd) Do() error {
	if c.doErr == nil {
		*c.log = append(*c.log, "do "+c.name)
	}
	return c.doErr
}

func (c cmd) Undo() error {
	if c.undoErr != nil && *c.undoErr != nil {
		return *c.undoErr
	}
	*c.log = append(*c.log, "undo "+c.name)
	return nil
}

func TestHubAndHistory(t *testing.T) {
	t.Run("hủy đăng ký chỉ gỡ đúng một lần đăng ký", func(t *testing.T) {
		h := &Hub{}
		n := 0
		fn := func(Event) { n++ }
		stop := h.Subscribe(fn)
		h.Subscribe(fn)
		h.Subscribe(fn)
		stop()
		stop()
		h.Publish(Event{1})
		if h.Len() != 2 || n != 2 {
			t.Errorf("3 lần đăng ký, hủy một lần (gọi 2 lượt): muốn Len 2 và 2 lời gọi, nhận Len %d và %d lời gọi", h.Len(), n)
		}
	})

	t.Run("người nghe tự hủy trong lúc được gọi không gây deadlock", func(t *testing.T) {
		h := &Hub{}
		var stop func()
		stop = h.Subscribe(func(Event) { stop() })
		done := make(chan struct{})
		go func() {
			h.Publish(Event{1})
			close(done)
		}()
		select {
		case <-done:
		case <-time.After(500 * time.Millisecond):
			t.Fatal("Publish bị treo: đang giữ khóa trong lúc gọi người nghe")
		}
		if h.Len() != 0 {
			t.Errorf("Người nghe đã tự hủy, muốn Len 0, nhận %d", h.Len())
		}
	})

	t.Run("một người nghe panic không chặn người khác", func(t *testing.T) {
		h := &Hub{}
		n := 0
		h.Subscribe(func(Event) { n++ })
		h.Subscribe(func(Event) { panic("hỏng") })
		h.Subscribe(func(Event) { n++ })
		h.Subscribe(func(Event) { panic("hỏng nữa") })
		h.Subscribe(func(Event) { n++ })
		defer func() {
			if r := recover(); r != nil {
				t.Errorf("panic của người nghe lọt ra ngoài Publish: %v", r)
			}
		}()
		h.Publish(Event{1})
		if n != 3 {
			t.Errorf("Muốn cả 3 người nghe lành được gọi, nhận %d", n)
		}
	})

	t.Run("hoàn tác theo thứ tự ngược", func(t *testing.T) {
		var log []string
		h := &History{}
		_ = h.Run(cmd{name: "A", log: &log})
		_ = h.Run(cmd{name: "B", log: &log})
		_ = h.Undo()
		_ = h.Undo()
		want := []string{"do A", "do B", "undo B", "undo A"}
		if !slices.Equal(log, want) {
			t.Errorf("Muốn %v, nhận %v", want, log)
		}
		if err := h.Undo(); !errors.Is(err, ErrNothingToUndo) {
			t.Errorf("Lịch sử rỗng: muốn ErrNothingToUndo, nhận %v", err)
		}
	})

	t.Run("lệnh chạy lỗi không vào lịch sử", func(t *testing.T) {
		var log []string
		h := &History{}
		_ = h.Run(cmd{name: "A", log: &log})
		if err := h.Run(cmd{name: "B", log: &log, doErr: errors.New("trùng giờ")}); err == nil {
			t.Error("Run phải trả lỗi của Do")
		}
		_ = h.Undo()
		if want := []string{"do A", "undo A"}; !slices.Equal(log, want) {
			t.Errorf("B chưa xảy ra nên không được hoàn tác. Muốn %v, nhận %v", want, log)
		}
	})

	t.Run("hoàn tác lỗi thì giữ lại để thử lại", func(t *testing.T) {
		var log []string
		h := &History{}
		fail := errors.New("mất mạng")
		_ = h.Run(cmd{name: "A", log: &log, undoErr: &fail})
		if err := h.Undo(); !errors.Is(err, fail) {
			t.Errorf("Muốn nhận lỗi của Undo, nhận %v", err)
		}
		fail = nil
		if err := h.Undo(); err != nil {
			t.Errorf("Lần thử lại phải hoàn tác được A, nhận %v", err)
		}
	})
}
