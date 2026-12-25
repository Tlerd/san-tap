package exercise

import (
	"crypto/sha256"
	"encoding/binary"
	"errors"
	"math"
)

type Sketch struct {
	w, d  int
	cells [][]uint64
}

func New(w, d int) *Sketch {
	cells := make([][]uint64, d)
	for i := range cells {
		cells[i] = make([]uint64, w)
	}
	return &Sketch{w: w, d: d, cells: cells}
}

func (s *Sketch) cell(row int, a, b uint64) *uint64 {
	return &s.cells[row][(a+uint64(row)*b)%uint64(s.w)]
}

func hash(key string) (uint64, uint64) {
	sum := sha256.Sum256([]byte(key))
	return binary.BigEndian.Uint64(sum[:8]), binary.BigEndian.Uint64(sum[8:16]) | 1
}

func (s *Sketch) Add(key string, n uint64) {
	a, b := hash(key)
	for i := range s.d {
		*s.cell(i, a, b) += n
	}
}

func (s *Sketch) Count(key string) uint64 {
	a, b := hash(key)
	lowest := uint64(math.MaxUint64)
	for i := range s.d {
		lowest = min(lowest, *s.cell(i, a, b))
	}
	return lowest
}

func (s *Sketch) Merge(other *Sketch) error {
	if s.w != other.w || s.d != other.d {
		return errors.New("hai sketch khác kích thước")
	}
	for i, row := range other.cells {
		for j, v := range row {
			s.cells[i][j] += v
		}
	}
	return nil
}
