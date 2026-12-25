package exercise

import (
	"strings"
	"time"
)

type Decision string

const (
	Send      Decision = "send"
	Wait      Decision = "wait"
	Block     Decision = "block"
	Challenge Decision = "challenge"
)

type sent struct {
	phone, ip string
	at        time.Time
}

type Gate struct {
	Cooldown       time.Duration
	DailyCap       int
	ChallengeAfter int
	log            []sent
}

func (g *Gate) Send(phone, ip string, solved bool, now time.Time) Decision {
	if !strings.HasPrefix(phone, "+84") {
		return Block
	}
	day, fromIP := 0, 0
	for _, s := range g.log {
		age := now.Sub(s.at)
		if s.phone == phone && age < g.Cooldown {
			return Wait
		}
		if age < 24*time.Hour {
			day++
		}
		if s.ip == ip && age < time.Hour {
			fromIP++
		}
	}
	if day >= g.DailyCap {
		return Block
	}
	if fromIP >= g.ChallengeAfter && !solved {
		return Challenge
	}
	g.log = append(g.log, sent{phone, ip, now})
	return Send
}
