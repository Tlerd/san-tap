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

// Load trả dữ liệu các phần lấy được và tên các phần tùy chọn bị thiếu.
func Load(ctx context.Context, parts []Part) (map[string]string, []string, error) {
	data := map[string]string{}
	var missing []string
	for _, p := range parts {
		v, err := p.Fetch(ctx)
		if err != nil {
			if p.Required {
				return nil, nil, fmt.Errorf("%s: %w", p.Name, err)
			}
			missing = append(missing, p.Name)
			continue
		}
		data[p.Name] = v
	}
	return data, missing, nil
}
