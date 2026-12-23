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

var next = map[Status]map[Action]Status{
	Pending:   {Confirm: Confirmed, Reject: Rejected, Expire: Expired, CustomerCancel: Cancelled},
	Confirmed: {CustomerCancel: Cancelled, OwnerCancel: Cancelled},
}

func Apply(from Status, a Action, minutesLeft int) (Status, error) {
	to, ok := next[from][a]
	if !ok {
		return from, ErrForbidden
	}
	if from == Confirmed && a == CustomerCancel && minutesLeft < 360 {
		return from, ErrCallOwner
	}
	return to, nil
}
