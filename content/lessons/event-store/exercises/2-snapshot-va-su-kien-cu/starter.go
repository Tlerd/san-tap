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

// Load hiện tại tin snapshot cuối danh sách và đọc sự kiện cũ như sự kiện mới.
func Load(snaps []Snapshot, eventsAfter func(version int) []Event, codeVersion int) State {
	var s State
	if len(snaps) > 0 {
		s = snaps[len(snaps)-1].State
	}
	for _, e := range eventsAfter(s.Version) {
		switch e.Type {
		case "ToppedUp", "Corrected":
			s.Balance += e.Amount
		case "Spent":
			s.Balance -= e.Amount
		}
	}
	return s
}
