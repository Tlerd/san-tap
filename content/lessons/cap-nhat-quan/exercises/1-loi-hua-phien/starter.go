package exercise

type Node struct {
	Name    string
	Version uint64
	Up      bool
}

type Session struct{ floor uint64 }

func (s *Session) Wrote(v uint64) { s.floor = v }

func (s *Session) Read(replicas []Node, primary Node) (string, bool) {
	for _, n := range replicas {
		if n.Up && n.Version >= s.floor {
			return n.Name, true
		}
	}
	return primary.Name, true
}
