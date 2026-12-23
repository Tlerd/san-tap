package exercise

import "errors"

var ErrUnknownRule = errors.New("không có bảng giá này")

// Start và End là số phút từ 00:00. 17:00 là 1020.
type Slot struct {
	Start, End           int
	HourNormal, HourPeak int64
}

type PriceRule func(s Slot) int64

func flatPrice(s Slot) int64 {
	return int64(s.End-s.Start) * s.HourNormal / 60
}

func peakPrice(s Slot) int64 {
	var sum int64
	for t := s.Start; t < s.End; t += 30 {
		if t >= 17*60 && t < 22*60 {
			sum += s.HourPeak
		} else {
			sum += s.HourNormal
		}
	}
	return sum / 2
}

func memberPrice(s Slot) int64 {
	return peakPrice(s) * 90 / 100
}

func DefaultRules() map[string]PriceRule {
	return map[string]PriceRule{
		"thuong":     flatPrice,
		"cao-diem":   peakPrice,
		"thanh-vien": memberPrice,
	}
}

func Quote(rules map[string]PriceRule, code string, s Slot) (int64, error) {
	rule, ok := rules[code]
	if !ok {
		return 0, ErrUnknownRule
	}
	return rule(s), nil
}
