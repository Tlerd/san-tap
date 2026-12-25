package exercise

import (
	"errors"
	"regexp"
	"strings"
	"testing"
)

var shape = regexp.MustCompile(`(?is)owner_id\s*=\s*\?.*customer_name\s+LIKE\s+\?\s+ESCAPE\s+'\\'.*LIMIT\s+\?\s*;?\s*$`)

func build(t *testing.T, p Params) (string, []any) {
	t.Helper()
	q, args, err := BuildSearch(7, p)
	if err != nil || len(args) != 3 {
		t.Fatalf("%+v: muốn 3 tham số, nhận %v, lỗi %v", p, args, err)
	}
	return q, args
}

func TestSearch(t *testing.T) {
	t.Run("tên có dấu nháy vẫn chỉ là dữ liệu", func(t *testing.T) {
		q, args := build(t, Params{Name: "O'Brien"})
		if !shape.MatchString(q) || strings.Contains(q, "Brien") || strings.Count(q, "?") != 3 {
			t.Errorf("Câu SQL phải dùng ba dấu ? đúng chỗ và không chứa tên: %s", q)
		}
		if args[0] != 7 || args[1] != "%O'Brien%" || args[2] != 20 {
			t.Errorf("Muốn [7 %%O'Brien%% 20], nhận %v", args)
		}
	})

	t.Run("ký tự đại diện của người dùng được thoát", func(t *testing.T) {
		for name, want := range map[string]string{"100%": `%100\%%`, "a_b": `%a\_b%`, `c\d`: `%c\\d%`} {
			if _, args := build(t, Params{Name: name}); args[1] != want {
				t.Errorf("Tên %q: muốn mẫu %q, nhận %q", name, want, args[1])
			}
		}
	})

	t.Run("cột sắp xếp lấy từ danh sách", func(t *testing.T) {
		for sort, column := range map[string]string{"": "customer_name", "name": "customer_name", "time": "start_at"} {
			q, _ := build(t, Params{Sort: sort})
			if !regexp.MustCompile(`(?i)ORDER\s+BY\s+` + column).MatchString(q) {
				t.Errorf("Sort %q: muốn ORDER BY %s, nhận %s", sort, column, q)
			}
		}
		for _, sort := range []string{"price", "start_at", "name desc"} {
			if _, _, err := BuildSearch(7, Params{Sort: sort}); !errors.Is(err, ErrBadSort) {
				t.Errorf("Sort %q: muốn ErrBadSort, nhận %v", sort, err)
			}
		}
	})

	t.Run("số dòng và độ dài tên có trần", func(t *testing.T) {
		for limit, want := range map[int]int{-1: 20, 0: 20, 1: 1, 50: 50, 1000000: 50} {
			if _, args := build(t, Params{Limit: limit}); args[2] != want {
				t.Errorf("Limit %d: muốn %d, nhận %v", limit, want, args[2])
			}
		}
		build(t, Params{Name: strings.Repeat("ệ", 100)})
		if _, _, err := BuildSearch(7, Params{Name: strings.Repeat("a", 101)}); !errors.Is(err, ErrTooLong) {
			t.Errorf("101 ký tự: muốn ErrTooLong, nhận %v", err)
		}
	})
}
