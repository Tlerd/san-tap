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

func Apply(s Store, source Source, e Event) (Outcome, error) {
	for {
		cur := s.Get(e.ID)
		if e.Version <= cur.Version {
			return Stale, nil
		}
		next := Row{Version: e.Version, Joined: e.Joined}
		done := Applied
		switch {
		case e.Kind == "snapshot":
		case e.Version == cur.Version+1:
			next.Joined = cur.Joined + e.Joined
		default:
			fresh, err := source(e.ID)
			if err != nil {
				return "", err
			}
			if fresh.Version <= cur.Version {
				return Stale, nil
			}
			next, done = fresh, Reloaded
		}
		if s.Swap(e.ID, cur.Version, next) {
			return done, nil
		}
	}
}
