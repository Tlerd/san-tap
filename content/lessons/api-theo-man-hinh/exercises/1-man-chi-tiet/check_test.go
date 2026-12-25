package exercise

import (
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"testing"
)

type fake struct {
	bookings              map[int]Booking
	userCalls, courtCalls int
}

func newFake() *fake {
	return &fake{bookings: map[int]Booking{
		42: {ID: 42, UserID: 7, CourtID: 3, Status: 1, Commission: 15000, PlayerIDs: []int{13, 11, 14, 12}},
		43: {ID: 43, UserID: 7, CourtID: 3, Status: 0},
	}}
}

func (f *fake) Booking(id int) (Booking, error) {
	b, ok := f.bookings[id]
	if !ok {
		return Booking{}, ErrNotFound
	}
	return b, nil
}

func (f *fake) Court(int) (Court, error) {
	f.courtCalls++
	return Court{ID: 3, Name: "Sân 3", VenueName: "Sân Cầu Vồng", Address: "12 Lê Lợi"}, nil
}

func (f *fake) Users(ids []int) ([]User, error) {
	f.userCalls++
	var out []User
	all := []User{{11, "An", "0901"}, {12, "Bình", "0902"}, {13, "Chi", "0903"}, {14, "Dũng", "0904"}}
	for _, u := range all {
		if slices.Contains(ids, u.ID) {
			out = append(out, u)
		}
	}
	return out, nil
}

func TestBuildDetail(t *testing.T) {
	t.Run("đủ dữ liệu cho màn hình và đúng hình dạng", func(t *testing.T) {
		d, err := BuildDetail(newFake(), 7, 42)
		if err != nil {
			t.Fatalf("Chủ đơn xem đơn 42: muốn không lỗi, nhận %v", err)
		}
		got, _ := json.Marshal(d)
		want := `{"id":42,"status":"confirmed","court":{"name":"Sân 3","venueName":"Sân Cầu Vồng","address":"12 Lê Lợi"},"players":[{"name":"Chi"},{"name":"An"},{"name":"Dũng"},{"name":"Bình"}]}`
		if string(got) != want {
			t.Errorf("JSON sai (chú ý thứ tự người chơi theo PlayerIDs)\nmuốn %s\nnhận %s", want, got)
		}
	})
	t.Run("lấy người chơi bằng một lần gọi", func(t *testing.T) {
		f := newFake()
		d, _ := BuildDetail(f, 7, 42)
		if len(d.Players) != 4 || f.userCalls != 1 {
			t.Errorf("Muốn 4 người chơi qua đúng 1 lần gọi Users, nhận %d người qua %d lần. Gọi từng người là lỗi N+1.", len(d.Players), f.userCalls)
		}
	})
	t.Run("người khác không xem được và không tốn thêm truy vấn", func(t *testing.T) {
		f := newFake()
		d, err := BuildDetail(f, 8, 42)
		if !errors.Is(err, ErrNotFound) || d.Court.Name != "" {
			t.Errorf("User 8 xem đơn của user 7: muốn ErrNotFound và Detail rỗng, nhận err=%v", err)
		}
		if f.courtCalls+f.userCalls != 0 {
			t.Errorf("Kiểm tra quyền trước khi lấy sân và người chơi, đã gọi thêm %d lần", f.courtCalls+f.userCalls)
		}
	})
	t.Run("đơn không tồn tại", func(t *testing.T) {
		if _, err := BuildDetail(newFake(), 7, 99); !errors.Is(err, ErrNotFound) {
			t.Errorf("Đơn 99: muốn ErrNotFound, nhận %v", err)
		}
	})
	t.Run("không có người chơi thì là mảng rỗng", func(t *testing.T) {
		d, err := BuildDetail(newFake(), 7, 43)
		got, _ := json.Marshal(d)
		if err != nil || !strings.Contains(string(got), `"players":[]`) || d.Status != "pending" {
			t.Errorf(`Đơn 43: muốn status "pending" và "players":[] (không phải null), nhận %s`, got)
		}
	})
}
