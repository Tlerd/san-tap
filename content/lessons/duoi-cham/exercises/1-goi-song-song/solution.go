package exercise

import (
	"context"
	"fmt"
	"time"
)

type Part struct {
	Name     string
	Required bool
	Timeout  time.Duration
	Fetch    func(ctx context.Context) (string, error)
}

type result struct {
	part  Part
	value string
	err   error
}

func fetch(ctx context.Context, p Part) result {
	c, stop := context.WithTimeout(ctx, p.Timeout)
	defer stop()
	done := make(chan result, 1)
	go func() {
		v, err := p.Fetch(c)
		done <- result{p, v, err}
	}()
	select {
	case r := <-done:
		return r
	case <-c.Done():
		return result{part: p, err: c.Err()}
	}
}

// Load trả dữ liệu các phần lấy được và tên các phần tùy chọn bị thiếu.
func Load(ctx context.Context, parts []Part) (map[string]string, []string, error) {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	results := make(chan result, len(parts))
	for _, p := range parts {
		go func() { results <- fetch(ctx, p) }()
	}
	data := map[string]string{}
	var missing []string
	for range parts {
		r := <-results
		if r.err == nil {
			data[r.part.Name] = r.value
			continue
		}
		if r.part.Required {
			return nil, nil, fmt.Errorf("%s: %w", r.part.Name, r.err)
		}
		missing = append(missing, r.part.Name)
	}
	return data, missing, nil
}
