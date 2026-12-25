package exercise

import "time"

type Decision string

const (
	Send      Decision = "send"
	Wait      Decision = "wait"
	Block     Decision = "block"
	Challenge Decision = "challenge"
)

type Gate struct {
	Cooldown       time.Duration
	DailyCap       int
	ChallengeAfter int
}

// Send đang gửi cho mọi yêu cầu. Hãy sửa.
func (g *Gate) Send(phone, ip string, solved bool, now time.Time) Decision {
	return Send
}
