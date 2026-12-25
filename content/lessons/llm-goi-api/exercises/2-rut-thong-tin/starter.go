package exercise

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"
)

var (
	ErrRefused   = errors.New("model từ chối")
	ErrNotUsable = errors.New("câu trả lời không dùng được")
	ErrInvalid   = errors.New("đơn không hợp lệ")
)

type Message struct{ Role, Text string }
type Reply struct{ Text, StopReason string }

type APIError struct {
	Status     int
	RetryAfter time.Duration
}

func (e *APIError) Error() string { return fmt.Sprintf("api %d", e.Status) }

type Model interface {
	Complete(ctx context.Context, msgs []Message) (Reply, error)
}

type Booking struct {
	CourtID int    `json:"courtId"`
	Date    string `json:"date"`
	Hour    int    `json:"hour"`
	Hours   int    `json:"hours"`
}

// Extract hiện tin mọi thứ model trả về.
func Extract(ctx context.Context, m Model, text string, courts []int, today string, sleep func(time.Duration)) (Booking, error) {
	reply, err := m.Complete(ctx, []Message{{"user", text}})
	if err != nil {
		return Booking{}, err
	}
	var b Booking
	err = json.Unmarshal([]byte(reply.Text), &b)
	return b, err
}
