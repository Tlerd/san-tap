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

func contains(n Node, target *Bundle) bool {
	b, ok := n.(*Bundle)
	if !ok {
		return false
	}
	if b == target {
		return true
	}
	for _, c := range b.children {
		if contains(c, target) {
			return true
		}
	}
	return false
}

func (b *Bundle) Add(child Node) error {
	if contains(child, b) {
		return ErrCycle
	}
	b.children = append(b.children, child)
	return nil
}

func (b *Bundle) Price() int64 {
	var sum int64
	for _, c := range b.children {
		sum += c.Price()
	}
	return max(sum-b.Discount, 0)
}

func (b *Bundle) walk(yield func(Item) bool) bool {
	for _, c := range b.children {
		switch n := c.(type) {
		case Item:
			if !yield(n) {
				return false
			}
		case *Bundle:
			if !n.walk(yield) {
				return false
			}
		}
	}
	return true
}

func (b *Bundle) Items() iter.Seq[Item] {
	return func(yield func(Item) bool) { b.walk(yield) }
}
