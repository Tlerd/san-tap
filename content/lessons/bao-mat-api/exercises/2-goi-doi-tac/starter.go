package exercise

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"time"
)

var ErrPartner = errors.New("đối tác không xác nhận")

type payment struct {
	OrderID string `json:"orderId"`
	Amount  int    `json:"amount"`
	Status  string `json:"status"`
}

// Paid mới chỉ nhìn status. Hãy sửa.
func Paid(ctx context.Context, client *http.Client, url, orderID string, amount int, timeout time.Duration) error {
	res, err := client.Get(url)
	if err != nil {
		return ErrPartner
	}
	defer res.Body.Close()
	var p payment
	json.NewDecoder(res.Body).Decode(&p)
	if p.Status != "PAID" {
		return ErrPartner
	}
	return nil
}
