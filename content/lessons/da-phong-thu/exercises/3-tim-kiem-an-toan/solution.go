package exercise

import (
	"errors"
	"strings"
	"unicode/utf8"
)

var (
	ErrBadSort = errors.New("kiểu sắp xếp không hỗ trợ")
	ErrTooLong = errors.New("tên quá dài")
)

type Params struct {
	Name, Sort string
	Limit      int
}

var columns = map[string]string{"": "customer_name", "name": "customer_name", "time": "start_at"}

var escapeLike = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

func BuildSearch(owner int, p Params) (string, []any, error) {
	column, ok := columns[p.Sort]
	if !ok {
		return "", nil, ErrBadSort
	}
	if utf8.RuneCountInString(p.Name) > 100 {
		return "", nil, ErrTooLong
	}
	limit := p.Limit
	if limit < 1 {
		limit = 20
	}
	limit = min(limit, 50)
	q := `SELECT id, customer_name, start_at FROM booking
		WHERE owner_id = ? AND customer_name LIKE ? ESCAPE '\'
		ORDER BY ` + column + `, id LIMIT ?`
	return q, []any{owner, "%" + escapeLike.Replace(p.Name) + "%", limit}, nil
}
