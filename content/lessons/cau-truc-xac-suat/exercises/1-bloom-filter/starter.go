package exercise

type Bloom struct {
	words []uint64
	m, k  int
}

// New đang dùng một kích thước cố định và một hàm hash.
func New(n int, p float64) *Bloom {
	return &Bloom{words: make([]uint64, 16), m: 1024, k: 1}
}

func (f *Bloom) Size() (m, k int) {
	return f.m, f.k
}

func (f *Bloom) Add(key string) {
	x := f.position(key)
	f.words[x/64] |= 1 << (x % 64)
}

func (f *Bloom) MayContain(key string) bool {
	x := f.position(key)
	return f.words[x/64]&(1<<(x%64)) != 0
}

func (f *Bloom) position(key string) int {
	h := 0
	for _, r := range key {
		h = (h*31 + int(r)) % f.m
	}
	return h
}
