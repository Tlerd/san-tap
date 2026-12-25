package exercise

import (
	"errors"
	"time"
)

var (
	ErrUnknownCourt  = errors.New("không biết sân này")
	ErrUnknownStatus = errors.New("trạng thái lạ")
	ErrBadSlot       = errors.New("khung giờ sai")
)

type PartnerSlot struct {
	Court         string
	Start         string // giờ Việt Nam
	Minutes       int
	Status        int
	PriceThousand int
}

type Hold struct {
	CourtID  string
	From, To time.Time // UTC
	Active   bool
	PriceVND int
}

func Translate(p PartnerSlot, courts map[string]string) (Hold, error) {
	court, ok := courts[p.Court]
	if !ok {
		return Hold{}, ErrUnknownCourt
	}
	var active bool
	switch p.Status {
	case 1, 2:
		active = true
	case 9:
	default:
		return Hold{}, ErrUnknownStatus
	}
	from, err := time.ParseInLocation("2006-01-02 15:04", p.Start, time.FixedZone("ICT", 7*60*60))
	if err != nil || p.Minutes <= 0 {
		return Hold{}, ErrBadSlot
	}
	from = from.UTC()
	return Hold{
		CourtID:  court,
		From:     from,
		To:       from.Add(time.Duration(p.Minutes) * time.Minute),
		Active:   active,
		PriceVND: p.PriceThousand * 1000,
	}, nil
}
