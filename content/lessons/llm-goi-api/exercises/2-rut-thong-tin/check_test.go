package exercise

import (
	"context"
	"errors"
	"testing"
	"time"
)

type step struct {
	reply Reply
	err   error
}

type fake struct {
	steps []step
	seen  [][]Message
}

func (f *fake) Complete(_ context.Context, msgs []Message) (Reply, error) {
	f.seen = append(f.seen, append([]Message(nil), msgs...))
	i := min(len(f.seen), len(f.steps)) - 1
	return f.steps[i].reply, f.steps[i].err
}

const good = `{"courtId":2,"date":"2026-12-26","hour":19,"hours":1}`

func ok(text string) step { return step{reply: Reply{text, "end_turn"}} }

func run(f *fake) (Booking, []time.Duration, error) {
	var slept []time.Duration
	b, err := Extract(context.Background(), f, "sân 2 tối mai", []int{1, 2}, "2026-12-25", func(d time.Duration) { slept = append(slept, d) })
	return b, slept, err
}

func TestExtract(t *testing.T) {
	t.Run("đơn đúng", func(t *testing.T) {
		b, _, err := run(&fake{steps: []step{ok(good)}})
		if err != nil || b != (Booking{2, "2026-12-26", 19, 1}) {
			t.Errorf("Nhận %+v, %v", b, err)
		}
	})
	t.Run("bị cắt hoặc bị từ chối thì không parse", func(t *testing.T) {
		for reason, want := range map[string]error{"max_tokens": ErrNotUsable, "refusal": ErrRefused, "gia_tri_moi": ErrNotUsable} {
			f := &fake{steps: []step{{reply: Reply{good, reason}}}}
			if _, _, err := run(f); !errors.Is(err, want) || len(f.seen) != 1 {
				t.Errorf("stop_reason %s: muốn %v sau 1 lần gọi, nhận %v sau %d lần", reason, want, err, len(f.seen))
			}
		}
	})
	t.Run("sân không tồn tại thì hỏi lại kèm lỗi", func(t *testing.T) {
		f := &fake{steps: []step{ok(`{"courtId":99,"date":"2026-12-26","hour":19,"hours":1}`), ok(good)}}
		b, _, err := run(f)
		if err != nil || b.CourtID != 2 || len(f.seen) != 2 {
			t.Fatalf("Muốn sửa được ở lần 2, nhận %+v, %v sau %d lần", b, err, len(f.seen))
		}
		if m := f.seen[1]; len(m) != 3 || m[1].Role != "assistant" || m[2].Role != "user" {
			t.Errorf("Lần hỏi lại phải gồm câu trả lời cũ và lời báo lỗi, nhận %+v", m)
		}
	})
	t.Run("luôn sai thì dừng sau 3 lần", func(t *testing.T) {
		for _, bad := range []string{`Dạ đây ạ: ` + good, `{"courtId":2,"date":"2026-12-26","hour":19,"hours":1,"price":0}`, `{"courtId":2,"date":"2026-12-24","hour":19,"hours":1}`, `{"courtId":2,"date":"2026-12-26","hour":1,"hours":1}`} {
			f := &fake{steps: []step{ok(bad)}}
			if _, _, err := run(f); !errors.Is(err, ErrInvalid) || len(f.seen) != 3 {
				t.Errorf("%s: muốn ErrInvalid sau 3 lần, nhận %v sau %d lần", bad, err, len(f.seen))
			}
		}
	})
	t.Run("429 và 529 thì chờ rồi thử lại", func(t *testing.T) {
		f := &fake{steps: []step{{err: &APIError{429, 7 * time.Second}}, {err: &APIError{Status: 529}}, ok(good)}}
		_, slept, err := run(f)
		if err != nil || len(slept) != 2 || slept[0] != 7*time.Second || slept[1] != 2*time.Second {
			t.Errorf("Muốn chờ 7s (retry-after) rồi 2s, nhận %v, lỗi %v", slept, err)
		}
	})
	t.Run("400 thì không gửi lại", func(t *testing.T) {
		f := &fake{steps: []step{{err: &APIError{Status: 400}}}}
		_, slept, err := run(f)
		var api *APIError
		if !errors.As(err, &api) || len(f.seen) != 1 || len(slept) != 0 {
			t.Errorf("Muốn trả ngay lỗi 400 sau 1 lần gọi, nhận %v sau %d lần", err, len(f.seen))
		}
	})
}
