package exercise

import (
	"errors"
	"iter"
)

var ErrCycle = errors.New("gói không được chứa chính nó")

type Node interface{ Price() int64 }

type Item struct {
	Name   string
	Amount int64
}

func (i Item) Price() int64 { return i.Amount }

type Bundle struct {
	Discount int64
	children []Node
}

func (b *Bundle) Add(child Node) error {
	b.children = append(b.children, child)
	return nil
}

// Bản cũ: chỉ đi được hai tầng.
func (b *Bundle) Price() int64 {
	var sum int64
	for _, c := range b.children {
		switch n := c.(type) {
		case Item:
			sum += n.Amount
		case *Bundle:
			for _, g := range n.children {
				if it, ok := g.(Item); ok {
					sum += it.Amount
				}
			}
		}
	}
	return sum - b.Discount
}

func (b *Bundle) Items() iter.Seq[Item] {
	return func(yield func(Item) bool) {}
}
