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

const layout = "2006-01-02T15:04:05"

func courtPK(court int) string { return "COURT#" + strconv.Itoa(court) }
func userPK(user string) string { return "USER#" + user }

func Items(b Booking) []Item {
	sk := b.Start.UTC().Format(layout) + "#" + b.ID
	return []Item{{courtPK(b.Court), sk, b.ID}, {userPK(b.User), sk, b.ID}}
}

func CourtDay(t Table, court int, day time.Time) []Item {
	d := day.UTC()
	return t.Query(courtPK(court), d.Format(time.DateOnly), d.AddDate(0, 0, 1).Format(time.DateOnly))
}

func UserUpcoming(t Table, user string, now time.Time) []Item {
	return t.Query(userPK(user), now.UTC().Format(layout), "~")
}
