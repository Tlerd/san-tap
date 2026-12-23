package exercise

import "errors"

type Status string
type Action string

const (
	Pending   Status = "PENDING"
	Confirmed Status = "CONFIRMED"
	Rejected  Status = "REJECTED"
	Expired   Status = "EXPIRED"
	Cancelled Status = "CANCELLED"

	Confirm        Action = "confirm"
	Reject         Action = "reject"
	Expire         Action = "expire"
	CustomerCancel Action = "customerCancel"
	OwnerCancel    Action = "ownerCancel"
)

var (
	ErrForbidden = errors.New("không được làm việc này ở trạng thái hiện tại")
	ErrCallOwner = errors.New("còn dưới 6 giờ, hãy gọi chủ sân")
)

// Bản cũ: chỉ cấm những gì người viết nhớ ra.
func Apply(from Status, a Action, minutesLeft int) (Status, error) {
	if from == Cancelled || from == Rejected {
		return from, ErrForbidden
	}
	switch a {
	case Confirm:
		return Confirmed, nil
	case Reject:
		return Rejected, nil
	case Expire:
		return Expired, nil
	}
	return Cancelled, nil
}
