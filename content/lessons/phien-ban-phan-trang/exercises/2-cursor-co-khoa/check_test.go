package exercise

import (
	"encoding/base64"
	"errors"
	"slices"
	"testing"
)

func data() []Booking {
	return []Booking{
		{6, 30, "PENDING"}, {2, 10, "PENDING"}, {5, 20, "PENDING"}, {1, 10, "PENDING"},
		{4, 20, "PENDING"}, {3, 20, "PENDING"}, {7, 15, "CONFIRMED"},
	}
}

func ids(items []Booking) []int {
	out := []int{}
	for _, b := range items {
		out = append(out, b.ID)
	}
	return out
}

func page(t *testing.T, all []Booking, cursor string) ([]int, string) {
	t.Helper()
	items, next, err := ListPage(all, "PENDING", cursor, 2)
	if err != nil {
		t.Fatalf("Không được lỗi, nhận: %v", err)
	}
	return ids(items), next
}

func readAll(t *testing.T, all []Booking) []int {
	t.Helper()
	var got []int
	cursor := ""
	for range 10 {
		p, next := page(t, all, cursor)
		got = append(got, p...)
		if next == "" {
			return got
		}
		cursor = next
	}
	t.Fatal("Phân trang không bao giờ dừng")
	return nil
}

func TestListPage(t *testing.T) {
	t.Run("đọc hết theo thứ tự, không sót đơn trùng giờ", func(t *testing.T) {
		if got := readAll(t, data()); !slices.Equal(got, []int{1, 2, 3, 4, 5, 6}) {
			t.Errorf("Muốn [1 2 3 4 5 6], nhận %v", got)
		}
	})
	t.Run("đơn đã đọc bị hủy thì trang sau không sót", func(t *testing.T) {
		all := data()
		_, next := page(t, all, "")
		all = slices.DeleteFunc(all, func(b Booking) bool { return b.ID == 1 || b.ID == 2 })
		if got, _ := page(t, all, next); !slices.Equal(got, []int{3, 4}) {
			t.Errorf("Sau khi xóa đơn 1 và mốc là đơn 2, trang sau muốn [3 4], nhận %v", got)
		}
	})
	t.Run("trang cuối vừa đủ thì không còn cursor", func(t *testing.T) {
		items, next, err := ListPage(data(), "PENDING", "", 6)
		if err != nil || len(items) != 6 || next != "" {
			t.Errorf("Muốn 6 đơn và next rỗng, nhận %d đơn, next %q, lỗi %v", len(items), next, err)
		}
	})
	t.Run("cursor của danh sách khác bị từ chối", func(t *testing.T) {
		_, next := page(t, data(), "")
		if _, _, err := ListPage(data(), "CONFIRMED", next, 2); !errors.Is(err, ErrBadCursor) {
			t.Errorf("Dùng cursor PENDING cho CONFIRMED: muốn ErrBadCursor, nhận %v", err)
		}
	})
	t.Run("cursor bị sửa một byte bị từ chối", func(t *testing.T) {
		_, next := page(t, data(), "")
		raw, err := base64.RawURLEncoding.DecodeString(next)
		if err != nil || len(raw) < 32 {
			t.Fatalf("Cursor muốn là base64.RawURLEncoding của nội dung kèm HMAC, nhận %q", next)
		}
		for _, i := range []int{2, len(raw) - 1} {
			bad := slices.Clone(raw)
			bad[i] ^= 1
			if _, _, err := ListPage(data(), "PENDING", base64.RawURLEncoding.EncodeToString(bad), 2); !errors.Is(err, ErrBadCursor) {
				t.Errorf("Sửa byte %d: muốn ErrBadCursor, nhận %v. Phải kiểm tra HMAC", i, err)
			}
		}
	})
	t.Run("chuỗi rác không làm panic", func(t *testing.T) {
		for _, s := range []string{"abc", "!!!", "4"} {
			if _, _, err := ListPage(data(), "PENDING", s, 2); !errors.Is(err, ErrBadCursor) {
				t.Errorf("Cursor %q: muốn ErrBadCursor, nhận %v", s, err)
			}
		}
	})
}
