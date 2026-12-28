package exercise

import "errors"

var (
	ErrHalted        = errors.New("lỗi vượt ngưỡng, đã quay lui")
	ErrNotEnoughData = errors.New("chưa đủ request để kết luận, đã quay lui")
)

type Deployer interface {
	// Set cho bản mới nhận percent phần trăm traffic. 0 là quay lui.
	Set(percent int)
	// Observe trả số request và số lỗi của bản mới ở tỷ lệ hiện tại.
	Observe() (requests, errs int)
}

func Rollout(d Deployer, stages []int, minRequests int, maxErrorRate float64) (int, error) {
	passed := 0
	for _, p := range stages {
		d.Set(p)
		requests, errs := d.Observe()
		if requests < minRequests {
			d.Set(0)
			return passed, ErrNotEnoughData
		}
		if float64(errs)/float64(requests) > maxErrorRate {
			d.Set(0)
			return passed, ErrHalted
		}
		passed = p
	}
	return passed, nil
}
