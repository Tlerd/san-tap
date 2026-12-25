package exercise

import (
	"cmp"
	"errors"
	"slices"
	"time"
)

type Base struct {
	ID         string
	Start, End time.Time
	OK         bool
}

type Segment struct {
	Seq      int
	From, To time.Time
}

var ErrNoPlan = errors.New("không đủ bản sao lưu để khôi phục")

func Plan(bases []Base, wals []Segment, target time.Time) (string, []int, error) {
	bs := slices.Clone(bases)
	slices.SortFunc(bs, func(a, b Base) int { return b.End.Compare(a.End) })
	ws := slices.Clone(wals)
	slices.SortFunc(ws, func(a, b Segment) int { return cmp.Compare(a.Seq, b.Seq) })

	for _, b := range bs {
		if !b.OK || b.End.After(target) {
			continue
		}
		var seqs []int
		for _, w := range ws {
			if len(seqs) == 0 {
				if w.From.After(b.Start) || !w.To.After(b.Start) {
					continue
				}
			} else if w.Seq != seqs[len(seqs)-1]+1 {
				break
			}
			seqs = append(seqs, w.Seq)
			if w.To.After(target) {
				return b.ID, seqs, nil
			}
		}
	}
	return "", nil, ErrNoPlan
}
