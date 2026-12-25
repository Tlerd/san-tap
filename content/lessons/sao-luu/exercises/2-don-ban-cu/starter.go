package exercise

import "time"

type Backup struct {
	ID       string
	At       time.Time
	Verified bool
}

// ToDelete đang xóa mọi bản cũ hơn 7 ngày, kể cả bản duy nhất đã khôi phục thử.
func ToDelete(backups []Backup, now time.Time) []string {
	var out []string
	for _, b := range backups {
		if now.Sub(b.At) >= 7*24*time.Hour {
			out = append(out, b.ID)
		}
	}
	return out
}
