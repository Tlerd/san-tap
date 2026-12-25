package exercise

type Sketch struct {
	w, d  int
	cells []uint64
}

func New(w, d int) *Sketch {
	return &Sketch{w: w, d: d, cells: make([]uint64, w)}
}

func (s *Sketch) col(key string) int {
	h := 0
	for _, r := range key {
		h = (h*31 + int(r)) % s.w
	}
	return h
}

// Add mới dùng một hàng.
func (s *Sketch) Add(key string, n uint64) {
	s.cells[s.col(key)] += n
}

func (s *Sketch) Count(key string) uint64 {
	return s.cells[s.col(key)]
}

func (s *Sketch) Merge(other *Sketch) error {
	return nil
}
