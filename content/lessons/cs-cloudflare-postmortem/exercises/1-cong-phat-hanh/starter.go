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
	// Đang đẩy thẳng tới tầng cuối, như đẩy cấu hình toàn cầu một lần.
	last := stages[len(stages)-1]
	d.Set(last)
	return last, nil
}
