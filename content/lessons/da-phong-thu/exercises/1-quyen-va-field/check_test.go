package exercise

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

const an, binh = 1, 2

func svc() *Service {
	return &Service{Bookings: map[int]*Booking{
		10: {ID: 10, OwnerID: an, Price: 200, Status: "PENDING", InternalNote: "khách hay trễ"},
	}}
}

func unchanged(t *testing.T, s *Service) {
	t.Helper()
	if b := *s.Bookings[10]; b != *svc().Bookings[10] {
		t.Errorf("Đơn không được đổi, nhận %+v", b)
	}
}

func TestBooking(t *testing.T) {
	t.Run("chủ đơn xem và sửa ghi chú", func(t *testing.T) {
		s := svc()
		if _, err := s.Update(an, 10, []byte(`{"note":"mang thêm vợt"}`)); err != nil {
			t.Fatalf("Chủ đơn sửa note: %v", err)
		}
		v, err := s.Get(an, 10)
		if err != nil || v.Note != "mang thêm vợt" || v.Price != 200 || v.ID != 10 {
			t.Errorf("Muốn đơn 10 giá 200 với note mới, nhận %+v, %v", v, err)
		}
	})

	t.Run("người khác nhận ErrNotFound và không đổi được gì", func(t *testing.T) {
		s := svc()
		if v, err := s.Get(binh, 10); !errors.Is(err, ErrNotFound) {
			t.Errorf("Get đơn người khác: muốn ErrNotFound, nhận %+v, %v", v, err)
		}
		if _, err := s.Update(binh, 10, []byte(`{"note":"x"}`)); !errors.Is(err, ErrNotFound) {
			t.Errorf("Update đơn người khác: muốn ErrNotFound, nhận %v", err)
		}
		if _, err := s.Update(binh, 10, []byte(`{`)); !errors.Is(err, ErrNotFound) {
			t.Errorf("Kiểm quyền phải trước khi đọc body, nhận %v", err)
		}
		if _, err := s.Get(an, 99); !errors.Is(err, ErrNotFound) {
			t.Errorf("Đơn không có: muốn ErrNotFound, nhận %v", err)
		}
		unchanged(t, s)
	})

	t.Run("không gán được field khác", func(t *testing.T) {
		for _, body := range []string{`{"price":1}`, `{"note":"x","status":"CONFIRMED"}`, `{"ownerId":2}`, `{}`, `{`, `{"note":"` + strings.Repeat("a", 201) + `"}`} {
			s := svc()
			if _, err := s.Update(an, 10, []byte(body)); !errors.Is(err, ErrBadInput) {
				t.Errorf("Body %.40s: muốn ErrBadInput, nhận %v", body, err)
			}
			unchanged(t, s)
		}
		if _, err := svc().Update(an, 10, []byte(`{"note":"`+strings.Repeat("ạ", 200)+`"}`)); err != nil {
			t.Errorf("200 ký tự có dấu vẫn hợp lệ, nhận %v", err)
		}
	})

	t.Run("không trả field nội bộ", func(t *testing.T) {
		v, _ := svc().Get(an, 10)
		out, _ := json.Marshal(v)
		for _, secret := range []string{"khách hay trễ", "internalNote", "ownerId"} {
			if strings.Contains(string(out), secret) {
				t.Errorf("Response không được chứa %q: %s", secret, out)
			}
		}
	})
}
