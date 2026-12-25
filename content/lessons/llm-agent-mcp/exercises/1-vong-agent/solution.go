package exercise

import (
	"context"
	"errors"
)

var (
	ErrStepLimit = errors.New("hết lượt gọi model")
	ErrStopped   = errors.New("model dừng bất thường")
)

type Call struct {
	ID, Name, Input string
}

type Result struct {
	ID      string
	Content string
	IsError bool
}

type Message struct {
	Role    string
	Text    string
	Calls   []Call
	Results []Result
}

type Turn struct {
	StopReason string
	Text       string
	Calls      []Call
}

type Model interface {
	Next(ctx context.Context, history []Message) (Turn, error)
}

type Tool func(ctx context.Context, input string) (string, error)

func Run(ctx context.Context, m Model, tools map[string]Tool, question string, maxCalls int) (string, error) {
	history := []Message{{Role: "user", Text: question}}
	for call := 1; call <= maxCalls; call++ {
		turn, err := m.Next(ctx, history)
		if err != nil {
			return "", err
		}
		if turn.StopReason != "tool_use" {
			if turn.StopReason != "end_turn" {
				return "", ErrStopped
			}
			return turn.Text, nil
		}
		if call == maxCalls {
			break
		}
		results := make([]Result, 0, len(turn.Calls))
		for _, c := range turn.Calls {
			r := Result{ID: c.ID}
			if fn, ok := tools[c.Name]; !ok {
				r.Content, r.IsError = "không có công cụ "+c.Name, true
			} else if out, err := fn(ctx, c.Input); err != nil {
				r.Content, r.IsError = err.Error(), true
			} else {
				r.Content = out
			}
			results = append(results, r)
		}
		history = append(history, Message{Role: "assistant", Calls: turn.Calls}, Message{Role: "user", Results: results})
	}
	return "", ErrStepLimit
}
