package exercise

import (
	"errors"
	"fmt"
	"strings"
)

var (
	ErrBadPhone  = errors.New("số điện thoại không hợp lệ")
	ErrTemporary = errors.New("nhà cung cấp đang lỗi, thử lại được")
)

type OtpSender interface {
	Send(phone, code string) error
}

type VendorRequest struct{ Msisdn, Text string }
type VendorResponse struct{ Status int }

type VendorAPI interface {
	Push(req VendorRequest) (VendorResponse, error)
}

type Adapter struct{ API VendorAPI }

func (a Adapter) Send(phone, code string) error {
	if len(phone) != 10 || !strings.HasPrefix(phone, "0") {
		return ErrBadPhone
	}
	res, err := a.API.Push(VendorRequest{Msisdn: "84" + phone[1:], Text: "Ma OTP cua ban la " + code})
	if err != nil {
		return fmt.Errorf("%w: %v", ErrTemporary, err)
	}
	switch res.Status {
	case 0:
		return nil
	case 3:
		return ErrBadPhone
	case 7:
		return ErrTemporary
	default:
		return fmt.Errorf("nhà cung cấp trả mã %d", res.Status)
	}
}
