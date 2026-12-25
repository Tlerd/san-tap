package exercise

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"
)

var ErrPartner = errors.New("đối tác không xác nhận")

type payment struct {
	OrderID string `json:"orderId"`
	Amount  int    `json:"amount"`
	Status  string `json:"status"`
}

func Paid(ctx context.Context, client *http.Client, url, orderID string, amount int, timeout time.Duration) error {
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return ErrPartner
	}
	c := *client
	c.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	res, err := c.Do(req)
	if err != nil {
		return ErrPartner
	}
	defer res.Body.Close()
	const max = 64 << 10
	data, err := io.ReadAll(io.LimitReader(res.Body, max+1))
	if err != nil || len(data) > max || res.StatusCode != http.StatusOK {
		return ErrPartner
	}
	var p payment
	if json.Unmarshal(data, &p) != nil || p.OrderID != orderID || p.Amount != amount || p.Status != "PAID" {
		return ErrPartner
	}
	return nil
}
