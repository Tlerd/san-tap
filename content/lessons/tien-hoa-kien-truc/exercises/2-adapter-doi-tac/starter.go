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

// Bản cũ: gì không phải "trống" đều coi là "bận".
func (p Partner) Check(ctx context.Context, court, hour int) (Availability, error) {
	res, err := p.Client.Get(fmt.Sprintf("%s/slots?court=%d&hour=%d", p.BaseURL, court, hour))
	if err != nil {
		return Busy, nil
	}
	defer res.Body.Close()
	var body struct{ Free bool }
	json.NewDecoder(res.Body).Decode(&body)
	if body.Free {
		return Free, nil
	}
	return Busy, nil
}

func Place(ctx context.Context, c Checker, orders Orders, court, hour int) (string, error) {
	a, _ := c.Check(ctx, court, hour)
	if a == Busy {
		return "", ErrTaken
	}
	return "PENDING", orders.Add(court, hour, "PENDING")
}
