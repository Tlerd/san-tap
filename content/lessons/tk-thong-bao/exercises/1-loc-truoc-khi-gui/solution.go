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
	expired := !m.Expires.IsZero() && !now.Before(m.Expires)
	if expired || (m.Kind == "marketing" && !prefs.Marketing) || p.seen[m.Key] {
		return "drop", time.Time{}
	}
	action, at := "send", time.Time{}
	local := now.In(prefs.Zone)
	if h := local.Hour(); m.Kind != "security" && (h >= 22 || h < 7) {
		if m.Kind == "marketing" {
			return "drop", time.Time{}
		}
		day := local.Day()
		if h >= 22 {
			day++
		}
		wake := time.Date(local.Year(), local.Month(), day, 7, 0, 0, 0, prefs.Zone)
		if m.Expires.IsZero() || wake.Before(m.Expires) {
			action, at = "delay", wake
		}
	}
	if p.seen == nil {
		p.seen = map[string]bool{}
	}
	p.seen[m.Key] = true
	return action, at
}
