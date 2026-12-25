package exercise

import (
	"encoding/json"
	"errors"
	"maps"
	"slices"
	"strings"
	"testing"
)

func fresh() Booking {
	return Booking{ID: 41, Note: "cũ", Players: 4, Status: "PENDING", PriceVND: 250000, CustomerPhone: "0900000000", InternalMemo: "khách hay trễ"}
}

func TestPatch(t *testing.T) {
	t.Run("sửa đúng trường và giữ trường không gửi", func(t *testing.T) {
		b := fresh()
		want := fresh()
		want.Note = "đến trễ"
		if err := ApplyPatch(&b, []byte(`{"note":"đến trễ"}`)); err != nil || b != want {
			t.Errorf("Muốn chỉ note đổi, nhận %+v, %v", b, err)
		}
		if err := ApplyPatch(&b, []byte(`{"players":6,"note":""}`)); err != nil || b.Players != 6 || b.Note != "" {
			t.Errorf("Muốn players=6 và note rỗng, nhận %+v, %v", b, err)
		}
	})
	t.Run("trường không được sửa bị từ chối", func(t *testing.T) {
		for _, body := range []string{`{"priceVnd":1000}`, `{"status":"PAID"}`, `{"id":99}`, `{"note":"a","internalMemo":"x"}`, `{"owner":1}`} {
			b := fresh()
			if err := ApplyPatch(&b, []byte(body)); !errors.Is(err, ErrBadInput) || b != fresh() {
				t.Errorf("%s: muốn ErrBadInput và đơn không đổi, nhận %v, %+v. Đây là mass assignment.", body, err, b)
			}
		}
	})
	t.Run("giá trị sai thì không đổi gì", func(t *testing.T) {
		for _, body := range []string{`{"players":0}`, `{"note":"ok","players":21}`, `{"note":"` + strings.Repeat("a", 201) + `"}`, `{"note":"a"} {"priceVnd":1}`, `{`, `{"note":"a"}` + strings.Repeat(" ", 2000)} {
			b := fresh()
			if err := ApplyPatch(&b, []byte(body)); !errors.Is(err, ErrBadInput) || b != fresh() {
				t.Errorf("%.40s: muốn ErrBadInput và đơn không đổi, nhận %v, %+v", body, err, b)
			}
		}
	})
}

func keys(t *testing.T, role string) []string {
	t.Helper()
	data, err := View(fresh(), role)
	var m map[string]any
	if err != nil || json.Unmarshal(data, &m) != nil {
		t.Fatalf("View %s: không đọc được JSON: %v", role, err)
	}
	return slices.Sorted(maps.Keys(m))
}

func TestView(t *testing.T) {
	t.Run("khách chỉ thấy năm trường", func(t *testing.T) {
		want := []string{"id", "note", "players", "priceVnd", "status"}
		if got := keys(t, "customer"); !slices.Equal(got, want) {
			t.Errorf("Muốn %v, nhận %v", want, got)
		}
	})
	t.Run("chủ sân thấy thêm liên hệ và ghi chú nội bộ", func(t *testing.T) {
		want := []string{"customerPhone", "id", "internalMemo", "note", "players", "priceVnd", "status"}
		if got := keys(t, "owner"); !slices.Equal(got, want) {
			t.Errorf("Muốn %v, nhận %v", want, got)
		}
	})
	t.Run("vai lạ bị từ chối", func(t *testing.T) {
		if data, err := View(fresh(), "guest"); !errors.Is(err, ErrRole) || len(data) != 0 {
			t.Errorf("Muốn ErrRole và không có dữ liệu, nhận %s, %v", data, err)
		}
	})
}
