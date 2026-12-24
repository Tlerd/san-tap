package exercise

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
)

type Availability int

const (
	Busy Availability = iota
	Free
	Unknown
)

var ErrTaken = errors.New("khung giờ đã có người đặt")

type Checker interface {
	Check(ctx context.Context, court, hour int) (Availability, error)
}

type Orders interface {
	Add(court, hour int, status string) error
}

type Partner struct {
	BaseURL string
	Client  *http.Client
}

func (p Partner) Check(ctx context.Context, court, hour int) (Availability, error) {
	url := fmt.Sprintf("%s/slots?court=%d&hour=%d", p.BaseURL, court, hour)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return Busy, err
	}
	res, err := p.Client.Do(req)
	if errors.Is(err, context.DeadlineExceeded) {
		return Unknown, nil
	}
	if err != nil {
		return Busy, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return Busy, fmt.Errorf("đối tác trả status %d", res.StatusCode)
	}
	var body struct{ Free *bool }
	if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
		return Busy, fmt.Errorf("đọc trả lời của đối tác: %w", err)
	}
	if body.Free == nil {
		return Busy, errors.New("đối tác không trả field free")
	}
	if *body.Free {
		return Free, nil
	}
	return Busy, nil
}

func Place(ctx context.Context, c Checker, orders Orders, court, hour int) (string, error) {
	a, err := c.Check(ctx, court, hour)
	if err != nil {
		return "", err
	}
	status := "PENDING"
	switch a {
	case Busy:
		return "", ErrTaken
	case Unknown:
		status = "CHECKING"
	}
	if err := orders.Add(court, hour, status); err != nil {
		return "", err
	}
	return status, nil
}
