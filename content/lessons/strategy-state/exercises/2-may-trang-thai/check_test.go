package exercise

import (
	"errors"
	"testing"
)

var allowed = map[string]Status{
	"PENDING confirm":          Confirmed,
	"PENDING reject":           Rejected,
	"PENDING expire":           Expired,
	"PENDING customerCancel":   Cancelled,
	"CONFIRMED customerCancel": Cancelled,
	"CONFIRMED ownerCancel":    Cancelled,
}

func sweep(t *testing.T, states []Status) {
	t.Helper()
	for _, from := range states {
		for _, a := range []Action{Confirm, Reject, Expire, CustomerCancel, OwnerCancel} {
			got, err := Apply(from, a, 1000)
			to, ok := allowed[string(from)+" "+string(a)]
			if ok && (err != nil || got != to) {
				t.Errorf("%s + %s: muốn %s, nhận %s (lỗi: %v)", from, a, to, got, err)
			}
			if !ok && (!errors.Is(err, ErrForbidden) || got != from) {
				t.Errorf("%s + %s bị cấm: muốn giữ %s và ErrForbidden, nhận %s (lỗi: %v)", from, a, from, got, err)
			}
		}
	}
}

func TestApply(t *testing.T) {
	t.Run("đơn đang chờ", func(t *testing.T) { sweep(t, []Status{Pending}) })
	t.Run("đơn đã xác nhận", func(t *testing.T) { sweep(t, []Status{Confirmed}) })
	t.Run("trạng thái cuối không đi đâu nữa", func(t *testing.T) { sweep(t, []Status{Rejected, Expired, Cancelled}) })
	t.Run("trạng thái lạ bị cấm mặc định", func(t *testing.T) { sweep(t, []Status{"NO SHOW", ""}) })

	t.Run("khách hủy đơn đã xác nhận đúng mốc 6 giờ", func(t *testing.T) {
		if got, err := Apply(Confirmed, CustomerCancel, 360); err != nil || got != Cancelled {
			t.Errorf("Còn đúng 360 phút thì được hủy, nhận %s (lỗi: %v)", got, err)
		}
		if got, err := Apply(Confirmed, CustomerCancel, 359); !errors.Is(err, ErrCallOwner) || got != Confirmed {
			t.Errorf("Còn 359 phút: muốn giữ CONFIRMED và ErrCallOwner, nhận %s (lỗi: %v)", got, err)
		}
	})

	t.Run("guard chỉ áp cho khách và đơn đã xác nhận", func(t *testing.T) {
		if got, err := Apply(Pending, CustomerCancel, 30); err != nil || got != Cancelled {
			t.Errorf("Đơn đang chờ khách hủy được dù còn 30 phút, nhận %s (lỗi: %v)", got, err)
		}
		if got, err := Apply(Confirmed, OwnerCancel, 30); err != nil || got != Cancelled {
			t.Errorf("Chủ sân không bị giới hạn 6 giờ, nhận %s (lỗi: %v)", got, err)
		}
	})
}
