package exercise

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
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

const maxCalls = 3

func Extract(ctx context.Context, m Model, text string, courts []int, today string, sleep func(time.Duration)) (Booking, error) {
	msgs := []Message{{"user", text}}
	wait := time.Second
	var last error
	for call := range maxCalls {
		reply, err := m.Complete(ctx, msgs)
		if err != nil {
			var api *APIError
			if !errors.As(err, &api) || (api.Status != 429 && api.Status != 500 && api.Status != 529) {
				return Booking{}, err
			}
			last = err
			if call < maxCalls-1 {
				d := wait
				if api.RetryAfter > 0 {
					d = api.RetryAfter
				}
				sleep(d)
				wait *= 2
			}
			continue
		}
		switch reply.StopReason {
		case "end_turn":
		case "refusal":
			return Booking{}, ErrRefused
		default:
			return Booking{}, ErrNotUsable
		}
		b, err := parse(reply.Text, courts, today)
		if err == nil {
			return b, nil
		}
		last = fmt.Errorf("%w: %w", ErrInvalid, err)
		msgs = append(msgs, Message{"assistant", reply.Text}, Message{"user", "JSON chưa hợp lệ: " + err.Error()})
	}
	return Booking{}, last
}

func parse(text string, courts []int, today string) (Booking, error) {
	var b Booking
	dec := json.NewDecoder(strings.NewReader(text))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&b); err != nil {
		return b, err
	}
	if !slices.Contains(courts, b.CourtID) {
		return b, fmt.Errorf("không có sân %d", b.CourtID)
	}
	if _, err := time.Parse("2006-01-02", b.Date); err != nil || b.Date < today {
		return b, fmt.Errorf("ngày %q không hợp lệ", b.Date)
	}
	if b.Hour < 5 || b.Hour > 21 || b.Hours < 1 || b.Hours > 3 {
		return b, fmt.Errorf("giờ %d, số giờ %d ngoài khoảng", b.Hour, b.Hours)
	}
	return b, nil
}
