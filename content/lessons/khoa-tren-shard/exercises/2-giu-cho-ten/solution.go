package exercise

import "errors"

var (
	ErrTaken   = errors.New("tên đã có người dùng")
	ErrExpired = errors.New("chỗ giữ tên đã hết hạn, hãy đăng ký lại")
)

type Claim struct {
	Slug, Token string
	VenueID     int
	At          int64 // lúc giữ chỗ, tính bằng giây
}

type Names interface {
	Reserve(c Claim) bool // false khi tên đã có dòng
	Activate(slug, token string) bool
	Release(slug, token string)
	Expired(before int64) []Claim // chỗ còn "reserved" có At < before
}

type Venues interface {
	Create(venueID int, slug string) error
	Exists(venueID int) bool
	Delete(venueID int)
}

func Register(n Names, v Venues, c Claim) error {
	if !n.Reserve(c) {
		return ErrTaken
	}
	if err := v.Create(c.VenueID, c.Slug); err != nil {
		return err
	}
	if !n.Activate(c.Slug, c.Token) {
		v.Delete(c.VenueID)
		return ErrExpired
	}
	return nil
}

func Sweep(n Names, v Venues, now, ttl int64) {
	for _, c := range n.Expired(now - ttl) {
		if v.Exists(c.VenueID) {
			n.Activate(c.Slug, c.Token)
		} else {
			n.Release(c.Slug, c.Token)
		}
	}
}
