package exercise

import (
	"context"
	"errors"
)

// SendAll gửi nhắc cho mọi số, tối đa workers lần gửi cùng lúc.
func SendAll(ctx context.Context, phones []string, workers int, send func(ctx context.Context, phone string) error) (int, error) {
	sent := 0
	var errs []error
	for _, p := range phones {
		if err := send(ctx, p); err != nil {
			errs = append(errs, err)
			continue
		}
		sent++
	}
	return sent, errors.Join(errs...)
}
