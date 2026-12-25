package exercise

import (
	"errors"
	"testing"
	"time"
)

var courts = map[string]string{"S-01": "court-7"}

func base() PartnerSlot {
	return PartnerSlot{Court: "S-01", Start: "2026-12-25 19:00", Minutes: 90, Status: 1, PriceThousand: 180}
}

func TestTranslate(t *testing.T) {
	t.Run("giờ Việt Nam đổi sang UTC", func(t *testing.T) {
		got, err := Translate(base(), courts)
		want := time.Date(2026, 12, 25, 12, 0, 0, 0, time.UTC)
		if err != nil || got.From != want || got.To != want.Add(90*time.Minute) || got.CourtID != "court-7" {
			t.Errorf("19:00 ở Việt Nam là 12:00 UTC, dài 90 phút, sân court-7. Nhận %+v, %v", got, err)
		}
	})

	t.Run("đơn vị nghìn đồng phải được dịch", func(t *testing.T) {
		got, _ := Translate(base(), courts)
		if got.PriceVND != 180000 {
			t.Errorf("180 nghìn là 180000 đồng, nhận %d", got.PriceVND)
		}
	})

	t.Run("chỉ 1 và 2 giữ chỗ, 9 là đã hủy", func(t *testing.T) {
		for status, want := range map[int]bool{1: true, 2: true, 9: false} {
			p := base()
			p.Status = status
			got, err := Translate(p, courts)
			if err != nil || got.Active != want {
				t.Errorf("Status %d: muốn Active %v, nhận %v, %v", status, want, got.Active, err)
			}
		}
	})

	t.Run("mã lạ thành lỗi, không đoán", func(t *testing.T) {
		p := base()
		p.Status = 3
		if got, err := Translate(p, courts); !errors.Is(err, ErrUnknownStatus) || got != (Hold{}) {
			t.Errorf("Status 3: muốn ErrUnknownStatus và Hold rỗng, nhận %+v, %v", got, err)
		}
		p = base()
		p.Court = "S-99"
		if _, err := Translate(p, courts); !errors.Is(err, ErrUnknownCourt) {
			t.Errorf("Sân lạ: muốn ErrUnknownCourt, nhận %v", err)
		}
	})

	t.Run("khung giờ sai bị từ chối", func(t *testing.T) {
		p := base()
		p.Minutes = 0
		if _, err := Translate(p, courts); !errors.Is(err, ErrBadSlot) {
			t.Errorf("Minutes 0: muốn ErrBadSlot, nhận %v", err)
		}
		p = base()
		p.Start = "25/12/2026 19h"
		if _, err := Translate(p, courts); !errors.Is(err, ErrBadSlot) {
			t.Errorf("Start sai dạng: muốn ErrBadSlot, nhận %v", err)
		}
	})
}
