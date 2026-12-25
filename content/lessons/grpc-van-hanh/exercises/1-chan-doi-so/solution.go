package exercise

import (
	"cmp"
	"slices"
)

type Field struct {
	Number int
	Name   string
	Type   string
}

type Message struct {
	Fields          []Field
	ReservedNumbers []int
	ReservedNames   []string
}

type Violation struct {
	Number int
	Code   string
}

func Breaking(old, new Message) []Violation {
	byName := map[string]Field{}
	byNumber := map[int]Field{}
	for _, f := range new.Fields {
		byName[f.Name] = f
		byNumber[f.Number] = f
	}
	var out []Violation
	add := func(n int, code string) { out = append(out, Violation{n, code}) }
	for _, o := range old.Fields {
		if f, ok := byName[o.Name]; ok && f.Number != o.Number {
			add(o.Number, "RENUMBERED")
			continue
		}
		if f, ok := byNumber[o.Number]; ok {
			if f.Name != o.Name {
				add(o.Number, "NAME_CHANGED")
			}
			if f.Type != o.Type {
				add(o.Number, "TYPE_CHANGED")
			}
			continue
		}
		if !slices.Contains(new.ReservedNumbers, o.Number) {
			add(o.Number, "NUMBER_NOT_RESERVED")
		}
		if !slices.Contains(new.ReservedNames, o.Name) {
			add(o.Number, "NAME_NOT_RESERVED")
		}
	}
	for _, n := range old.ReservedNumbers {
		if !slices.Contains(new.ReservedNumbers, n) {
			add(n, "RESERVATION_REMOVED")
		}
	}
	slices.SortFunc(out, func(a, b Violation) int {
		return cmp.Or(cmp.Compare(a.Number, b.Number), cmp.Compare(a.Code, b.Code))
	})
	return out
}
