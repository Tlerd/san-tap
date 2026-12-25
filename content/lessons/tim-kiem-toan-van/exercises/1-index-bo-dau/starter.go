package exercise

import (
	"slices"
	"strings"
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

type Index struct {
	docs map[int]string
}

func NewIndex() *Index {
	return &Index{docs: map[int]string{}}
}

func (ix *Index) Add(id int, text string) {
	ix.docs[id] = text
}

func (ix *Index) Remove(id int) {
	delete(ix.docs, id)
}

// Search đang tìm chứa chuỗi, giống ILIKE.
func (ix *Index) Search(q string) []int {
	var out []int
	for id, text := range ix.docs {
		if q != "" && strings.Contains(strings.ToLower(text), strings.ToLower(q)) {
			out = append(out, id)
		}
	}
	slices.Sort(out)
	return out
}
