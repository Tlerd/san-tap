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

// Run hiện lặp chừng nào model còn đòi công cụ.
func Run(ctx context.Context, m Model, tools map[string]Tool, question string, maxCalls int) (string, error) {
	history := []Message{{Role: "user", Text: question}}
	for {
		turn, err := m.Next(ctx, history)
		if err != nil {
			return "", err
		}
		if turn.StopReason != "tool_use" {
			return turn.Text, nil
		}
		for _, c := range turn.Calls {
			out, err := tools[c.Name](ctx, c.Input)
			if err != nil {
				return "", err
			}
			history = append(history, Message{Role: "user", Results: []Result{{ID: c.ID, Content: out}}})
		}
	}
}
