package exercise

import "errors"

var ErrUnknownRule = errors.New("không có bảng giá này")

// Start và End là số phút từ 00:00. 17:00 là 1020.
type Slot struct {
	Start, End           int
	HourNormal, HourPeak int64
}

type PriceRule func(s Slot) int64

func DefaultRules() map[string]PriceRule {
	return map[string]PriceRule{}
}

func Quote(rules map[string]PriceRule, code string, s Slot) (int64, error) {
	hours := int64(s.End-s.Start) / 60
	switch code {
	case "thuong":
		return hours * s.HourNormal, nil
	default:
		return hours * s.HourPeak, nil
	}
}
