package exercise

import "time"

type Message struct {
	Key     string
	Kind    string // "security", "transaction", "marketing"
	Expires time.Time
}

type Prefs struct {
	Marketing bool
	Zone      *time.Location
}

type Planner struct{ seen map[string]bool }

// Decide trả "send", "delay" (kèm giờ gửi) hoặc "drop".
func (p *Planner) Decide(m Message, prefs Prefs, now time.Time) (string, time.Time) {
	if now.Hour() >= 22 && now.Hour() < 7 {
		return "delay", now.Add(9 * time.Hour)
	}
	return "send", time.Time{}
}
