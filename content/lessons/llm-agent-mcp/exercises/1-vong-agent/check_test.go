package exercise

import (
	"context"
	"errors"
	"testing"
)

type fake struct {
	turns []Turn
	seen  [][]Message
}

func (f *fake) Next(_ context.Context, h []Message) (Turn, error) {
	f.seen = append(f.seen, append([]Message(nil), h...))
	if len(f.seen) > 30 {
		return Turn{}, errors.New("gọi model hơn 30 lần: vòng lặp không có trần")
	}
	return f.turns[min(len(f.seen), len(f.turns))-1], nil
}

func use(calls ...Call) Turn { return Turn{StopReason: "tool_use", Calls: calls} }

var done = Turn{StopReason: "end_turn", Text: "Đơn 12 đã trả."}

func safe(t *testing.T, f *fake, tools map[string]Tool, max int) (out string, err error) {
	t.Helper()
	defer func() {
		if p := recover(); p != nil {
			t.Fatalf("Vòng lặp bị panic: %v. Công cụ lạ phải thành Result lỗi", p)
		}
	}()
	return Run(context.Background(), f, tools, "xem đơn 12", max)
}

func tools(ran *int) map[string]Tool {
	return map[string]Tool{
		"xem_don": func(_ context.Context, in string) (string, error) { *ran++; return "đơn " + in, nil },
		"hong": func(context.Context, string) (string, error) { *ran++; return "", errors.New("hết thời gian chờ") },
	}
}

func TestLoop(t *testing.T) {
	t.Run("một công cụ rồi trả lời", func(t *testing.T) {
		ran := 0
		f := &fake{turns: []Turn{use(Call{"a", "xem_don", "12"}), done}}
		out, err := safe(t, f, tools(&ran), 5)
		if err != nil || out != done.Text || ran != 1 {
			t.Fatalf("Nhận %q, %v, công cụ chạy %d lần", out, err, ran)
		}
		h := f.seen[1]
		if len(h) != 3 || h[1].Role != "assistant" || len(h[1].Calls) != 1 || len(h[2].Results) != 1 || h[2].Results[0].ID != "a" {
			t.Errorf("Lịch sử lần 2 phải là user, assistant (Calls), user (Results), nhận %+v", h)
		}
	})
	t.Run("nhiều call, lỗi và công cụ lạ vẫn đủ kết quả", func(t *testing.T) {
		ran := 0
		f := &fake{turns: []Turn{use(Call{"a", "xem_don", "12"}, Call{"b", "hong", ""}, Call{"c", "xoa_het", ""}), done}}
		if _, err := safe(t, f, tools(&ran), 5); err != nil {
			t.Fatalf("Lỗi công cụ không được làm hỏng vòng: %v", err)
		}
		h := f.seen[1]
		r := h[len(h)-1].Results
		if len(r) != 3 || r[0].IsError || !r[1].IsError || !r[2].IsError || r[1].ID != "b" || r[2].ID != "c" || r[1].Content == "" {
			t.Errorf("Muốn một tin user với 3 kết quả đúng thứ tự, 2 cái lỗi, nhận %+v", r)
		}
	})
	t.Run("công cụ luôn lỗi thì dừng đúng trần", func(t *testing.T) {
		ran := 0
		f := &fake{turns: []Turn{use(Call{"a", "hong", ""})}}
		_, err := safe(t, f, tools(&ran), 6)
		if !errors.Is(err, ErrStepLimit) || len(f.seen) != 6 || ran != 5 {
			t.Errorf("Muốn ErrStepLimit, 6 lần gọi model và 5 lần chạy công cụ, nhận %v, %d, %d", err, len(f.seen), ran)
		}
	})
	t.Run("bị cắt thì không coi là câu trả lời", func(t *testing.T) {
		ran := 0
		f := &fake{turns: []Turn{{StopReason: "max_tokens", Text: "Đơn 1"}}}
		if out, err := safe(t, f, tools(&ran), 5); !errors.Is(err, ErrStopped) {
			t.Errorf("Muốn ErrStopped, nhận %q, %v", out, err)
		}
	})
}
