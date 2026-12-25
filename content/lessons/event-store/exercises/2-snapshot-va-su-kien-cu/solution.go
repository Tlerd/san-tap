package exercise

type Event struct {
	Version int // vị trí trong stream, bắt đầu từ 1
	Type    string
	Schema  int
	Amount  int
}

type State struct {
	Balance int // đồng
	Version int
}

type Snapshot struct {
	CodeVersion int
	State       State
}

// upcast đổi sự kiện cũ sang dạng mới trong bộ nhớ.
func upcast(e Event) Event {
	if e.Schema == 1 {
		e.Schema, e.Amount = 2, e.Amount*1000
	}
	return e
}

// Load dựng trạng thái từ snapshot dùng được mới nhất và phần đuôi.
func Load(snaps []Snapshot, eventsAfter func(version int) []Event, codeVersion int) State {
	var s State
	for _, snap := range snaps {
		if snap.CodeVersion == codeVersion && snap.State.Version > s.Version {
			s = snap.State
		}
	}
	for _, e := range eventsAfter(s.Version) {
		e = upcast(e)
		switch e.Type {
		case "ToppedUp", "Corrected":
			s.Balance += e.Amount
		case "Spent":
			s.Balance -= e.Amount
		}
		s.Version = e.Version
	}
	return s
}
