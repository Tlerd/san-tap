package exercise

import (
	"maps"
	"slices"
	"strings"
	"testing"
)

var (
	an    = User{ID: 1, Role: "customer"}
	dung  = User{ID: 2, Role: "staff", VenueID: 10}
	binh  = User{ID: 3, Role: "owner"}
	chi   = User{ID: 4, Role: "owner"}
	other = User{ID: 5, Role: "auditor"}
)

var (
	mine   = Booking{ID: 100, CustomerID: 1, VenueID: 10, OwnerID: 3, Court: "Sân 1", Phone: "0901", Price: 200000}
	played = Booking{ID: 101, CustomerID: 1, VenueID: 10, OwnerID: 3, Court: "Sân 1", Phone: "0901", Price: 200000, Played: true}
)

func TestPolicy(t *testing.T) {
	cells := []struct {
		u      User
		action string
		b      Booking
		want   bool
	}{
		{an, "view", mine, true}, {an, "cancel", mine, true}, {an, "cancel", played, false}, {an, "refund", mine, false}, {an, "confirm", mine, false},
		{User{ID: 9, Role: "customer"}, "view", mine, false},
		{dung, "view", mine, true}, {dung, "confirm", mine, true}, {dung, "confirm", played, false}, {dung, "refund", mine, false}, {dung, "cancel", mine, false},
		{User{ID: 6, Role: "staff", VenueID: 11}, "view", mine, false},
		{User{ID: 7, Role: "staff"}, "view", Booking{ID: 1}, false},
		{binh, "refund", played, true}, {chi, "view", mine, false}, {chi, "refund", mine, false}, {binh, "delete", mine, false},
		{other, "view", mine, false},
	}
	t.Run("ma trận quyền, gồm các ô phải từ chối", func(t *testing.T) {
		for _, c := range cells {
			if got := Can(c.u, c.action, c.b); got != c.want {
				t.Errorf("%s (id %d) %s đơn %d: muốn %v, nhận %v", c.u.Role, c.u.ID, c.action, c.b.ID, c.want, got)
			}
		}
	})

	t.Run("mỗi vai chỉ thấy trường được phép", func(t *testing.T) {
		for _, c := range []struct {
			u    User
			keys string
		}{{an, "court,id,price"}, {dung, "court,id,phone"}, {binh, "court,id,phone,price"}} {
			v, ok := View(c.u, mine)
			got := strings.Join(slices.Sorted(maps.Keys(v)), ",")
			if !ok || got != c.keys {
				t.Errorf("%s: muốn trường %s, nhận %s (ok=%v)", c.u.Role, c.keys, got, ok)
			}
		}
	})

	t.Run("không được xem thì không trả trường nào", func(t *testing.T) {
		for _, u := range []User{chi, other} {
			if v, ok := View(u, mine); ok || len(v) != 0 {
				t.Errorf("%s: muốn từ chối và map rỗng, nhận %v, %v", u.Role, v, ok)
			}
		}
	})
}
