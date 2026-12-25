package exercise

import (
	"crypto/sha256"
	"encoding/binary"
	"math"
)

type Bloom struct {
	words []uint64
	m, k  int
}

func New(n int, p float64) *Bloom {
	m := int(math.Ceil(float64(n) * -math.Log(p) / (math.Ln2 * math.Ln2)))
	k := int(math.Ceil(-math.Log(p) / math.Ln2))
	return &Bloom{words: make([]uint64, (m+63)/64), m: m, k: k}
}

func (f *Bloom) Size() (m, k int) {
	return f.m, f.k
}

func (f *Bloom) each(key string, do func(word int, mask uint64) bool) bool {
	sum := sha256.Sum256([]byte(key))
	a := binary.BigEndian.Uint64(sum[:8])
	b := binary.BigEndian.Uint64(sum[8:16]) | 1
	for i := range f.k {
		x := (a + uint64(i)*b) % uint64(f.m)
		if !do(int(x/64), 1<<(x%64)) {
			return false
		}
	}
	return true
}

func (f *Bloom) Add(key string) {
	f.each(key, func(w int, mask uint64) bool {
		f.words[w] |= mask
		return true
	})
}

func (f *Bloom) MayContain(key string) bool {
	return f.each(key, func(w int, mask uint64) bool {
		return f.words[w]&mask != 0
	})
}
