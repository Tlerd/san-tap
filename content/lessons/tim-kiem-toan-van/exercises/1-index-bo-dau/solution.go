package exercise

import (
	"cmp"
	"slices"
	"strings"
	"unicode"
)

// base đổi chữ thường có dấu sang chữ không dấu.
var base = func() map[rune]rune {
	m := map[rune]rune{}
	for to, from := range map[rune]string{
		'a': "àáảãạăằắẳẵặâầấẩẫậ",
		'e': "èéẻẽẹêềếểễệ",
		'i': "ìíỉĩị",
		'o': "òóỏõọôồốổỗộơờớởỡợ",
		'u': "ùúủũụưừứửữự",
		'y': "ỳýỷỹỵ",
		'd': "đ",
	} {
		for _, r := range from {
			m[r] = to
		}
	}
	return m
}()

func words(text string) []string {
	return strings.FieldsFunc(strings.ToLower(text), func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsNumber(r) && !unicode.Is(unicode.Mn, r)
	})
}

func fold(word string) string {
	return strings.Map(func(r rune) rune {
		if unicode.Is(unicode.Mn, r) {
			return -1
		}
		if to, ok := base[r]; ok {
			return to
		}
		return r
	}, word)
}

type doc struct {
	exact, folded map[string]bool
}

type Index struct {
	docs map[int]doc
}

func NewIndex() *Index {
	return &Index{docs: map[int]doc{}}
}

// Bài này duyệt mọi tài liệu cho gọn; index thật đi từ từ sang posting list.
func (ix *Index) Add(id int, text string) {
	d := doc{map[string]bool{}, map[string]bool{}}
	for _, w := range words(text) {
		d.exact[w] = true
		d.folded[fold(w)] = true
	}
	ix.docs[id] = d
}

func (ix *Index) Remove(id int) {
	delete(ix.docs, id)
}

func (ix *Index) Search(q string) []int {
	terms := words(q)
	if len(terms) == 0 {
		return nil
	}
	exact := map[int]int{}
	var out []int
next:
	for id, d := range ix.docs {
		n := 0
		for _, t := range terms {
			if !d.folded[fold(t)] {
				continue next
			}
			if d.exact[t] {
				n++
			}
		}
		exact[id] = n
		out = append(out, id)
	}
	slices.SortFunc(out, func(a, b int) int {
		return cmp.Or(cmp.Compare(exact[b], exact[a]), cmp.Compare(a, b))
	})
	return out
}
