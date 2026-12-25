package exercise

import (
	"context"
	"errors"
	"os/exec"
	"regexp"
	"strconv"
	"strings"
)

var ErrInput = errors.New("đầu vào không hợp lệ")

var (
	sortCols = map[string]string{"name": "name", "price": "price"}
	sortDirs = map[string]string{"asc": "ASC", "desc": "DESC"}
	likeEsc  = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	fileName = regexp.MustCompile(`^[a-z0-9][a-z0-9._-]*\.(jpg|png)$`)
)

func SearchQuery(q, sort, dir string) (string, []any, error) {
	col, okCol := sortCols[sort]
	way, okWay := sortDirs[dir]
	if !okCol || !okWay {
		return "", nil, ErrInput
	}
	sql := `SELECT name, price FROM court WHERE name LIKE ? ESCAPE '\' ORDER BY ` + col + " " + way
	return sql, []any{"%" + likeEsc.Replace(q) + "%"}, nil
}

func ThumbCmd(ctx context.Context, width, src, dst string) (*exec.Cmd, error) {
	n, err := strconv.Atoi(width)
	if err != nil || n < 1 || n > 2000 || !fileName.MatchString(src) || !fileName.MatchString(dst) {
		return nil, ErrInput
	}
	return exec.CommandContext(ctx, "thumbtool", "--width", strconv.Itoa(n), "--", src, dst), nil
}
