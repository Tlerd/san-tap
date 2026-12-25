package exercise

import (
	"context"
	"errors"
	"fmt"
	"os/exec"
)

var ErrInput = errors.New("đầu vào không hợp lệ")

// SearchQuery đang nối chuỗi. Hãy sửa.
func SearchQuery(q, sort, dir string) (string, []any, error) {
	sql := fmt.Sprintf("SELECT name, price FROM court WHERE name LIKE '%%%s%%' ORDER BY %s %s", q, sort, dir)
	return sql, nil, nil
}

// ThumbCmd đang đưa mọi thứ qua shell. Hãy sửa.
func ThumbCmd(ctx context.Context, width, src, dst string) (*exec.Cmd, error) {
	return exec.CommandContext(ctx, "sh", "-c", "thumbtool --width "+width+" "+src+" "+dst), nil
}
