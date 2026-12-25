package exercise

import (
	"strconv"
	"time"
)

type Booking struct {
	ID    string
	Court int
	User  string
	Start time.Time
}

type Item struct{ PK, SK, ID string }

type Table interface {
	Query(pk, from, to string) []Item
}

// Items: khóa hiện tại dùng giờ viết tay và chỉ phục vụ câu hỏi theo sân.
func Items(b Booking) []Item {
	sk := b.Start.Format("2/1/2006 15:04")
	return []Item{{"COURT#" + strconv.Itoa(b.Court), sk, b.ID}}
}

func CourtDay(t Table, court int, day time.Time) []Item {
	return nil
}

func UserUpcoming(t Table, user string, now time.Time) []Item {
	return nil
}
