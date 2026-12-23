package exercise

import "errors"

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

// Bản cũ: chỉ nhìn err.
func (a Adapter) Send(phone, code string) error {
	_, err := a.API.Push(VendorRequest{Msisdn: phone, Text: code})
	return err
}
