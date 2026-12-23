package exercise

import (
	"context"
	"errors"
	"fmt"
	"testing"
)

func TestClassify(t *testing.T) {
	cases := []struct {
		name       string
		status     int
		err        error
		repeatable bool
		state      State
		retry      bool
	}{
		{"201 là thành công", 201, nil, false, Succeeded, false},
		{"timeout khi trừ tiền là chưa biết và không gửi lại", 0, fmt.Errorf("charge: %w", context.DeadlineExceeded), false, Unknown, false},
		{"timeout khi đọc thì gửi lại được", 0, context.DeadlineExceeded, true, Unknown, true},
		{"đứt kết nối sau khi gửi là chưa biết", 0, errors.New("connection reset"), false, Unknown, false},
		{"chưa gửi được thì gửi lại được", 0, fmt.Errorf("dial: %w", ErrNotSent), false, Failed, true},
		{"người gọi hủy thì không gửi lại", 0, context.Canceled, true, Unknown, false},
		{"429 gửi lại được", 429, nil, false, Failed, true},
		{"503 của nhà cung cấp này gửi lại được", 503, nil, false, Failed, true},
		{"500 khi ghi là chưa biết", 500, nil, false, Unknown, false},
		{"502 khi đọc thì gửi lại", 502, nil, true, Unknown, true},
		{"504 khi ghi là chưa biết", 504, nil, false, Unknown, false},
		{"400 là vĩnh viễn", 400, nil, true, Failed, false},
		{"422 là vĩnh viễn", 422, nil, true, Failed, false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			state, retry := Classify(c.status, c.err, c.repeatable)
			if state != c.state || retry != c.retry {
				t.Errorf("Muốn (%s, %v), nhận (%s, %v)", c.state, c.retry, state, retry)
			}
		})
	}
}
