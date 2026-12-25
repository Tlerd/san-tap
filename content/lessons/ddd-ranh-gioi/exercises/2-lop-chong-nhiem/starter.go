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
	from, err := time.Parse("2006-01-02 15:04", p.Start)
	if err != nil {
		return Hold{}, ErrBadSlot
	}
	return Hold{
		CourtID:  courts[p.Court],
		From:     from,
		To:       from.Add(time.Duration(p.Minutes) * time.Minute),
		Active:   p.Status != 9,
		PriceVND: p.PriceThousand,
	}, nil
}
