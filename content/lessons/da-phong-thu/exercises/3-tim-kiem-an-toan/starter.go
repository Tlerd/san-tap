package exercise

import (
	"errors"
	"fmt"
)

var (
	ErrBadSort = errors.New("kiểu sắp xếp không hỗ trợ")
	ErrTooLong = errors.New("tên quá dài")
)

type Params struct {
	Name, Sort string
	Limit      int
}

func BuildSearch(owner int, p Params) (string, []any, error) {
	q := fmt.Sprintf("SELECT id, customer_name, start_at FROM booking WHERE owner_id = %d AND customer_name LIKE '%%%s%%' ORDER BY %s LIMIT %d",
		owner, p.Name, p.Sort, p.Limit)
	return q, nil, nil
}
