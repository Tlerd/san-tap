package exercise

type Row struct{ Version, Joined int }

type Event struct {
	ID      string
	Kind    string // "snapshot" hoặc "delta"
	Version int
	Joined  int
}

type Store interface {
	Get(id string) Row
	// Swap ghi row chỉ khi dòng vẫn ở oldVersion.
	Swap(id string, oldVersion int, row Row) bool
}

type Source func(id string) (Row, error)

type Outcome string

const (
	Applied  Outcome = "applied"
	Stale    Outcome = "stale"
	Reloaded Outcome = "reloaded"
)

// Apply đang ghi mọi tin theo thứ tự tới.
func Apply(s Store, source Source, e Event) (Outcome, error) {
	cur := s.Get(e.ID)
	next := Row{Version: e.Version, Joined: e.Joined}
	if e.Kind == "delta" {
		next.Joined = cur.Joined + e.Joined
	}
	s.Swap(e.ID, cur.Version, next)
	return Applied, nil
}
