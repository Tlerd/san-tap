package learn

import (
	"strings"
	"unicode"
	"unicode/utf8"

	"santap/internal/content"
)

const maxHits = 30

var accents = func() map[rune]rune {
	m := map[rune]rune{}
	for base, list := range map[rune]string{
		'a': "àáảãạăằắẳẵặâầấẩẫậ", 'e': "èéẻẽẹêềếểễệ", 'i': "ìíỉĩị",
		'o': "òóỏõọôồốổỗộơờớởỡợ", 'u': "ùúủũụưừứửữự", 'y': "ỳýỷỹỵ", 'd': "đ",
	} {
		for _, r := range list {
			m[r] = base
		}
	}
	return m
}()

// fold lowers the text and drops Vietnamese marks, one rune for one rune, so
// that "dat san" finds "đặt sân" and positions stay the same.
func fold(s string) string {
	return strings.Map(func(r rune) rune {
		r = unicode.ToLower(r)
		if base, ok := accents[r]; ok {
			return base
		}
		return r
	}, s)
}

// Search looks in titles, summaries and lesson text. Quiz answers are left out.
func (s *Service) Search(query string) []Hit {
	hits := []Hit{}
	q := fold(strings.TrimSpace(query))
	if utf8.RuneCountInString(q) < 2 {
		return hits
	}
	// Giáo trình dài: khớp ở tên bài được giữ trước, kẻo chữ trong bài của các chặng đầu chiếm hết chỗ.
	var inText []Hit
	snap := s.library.Snapshot()
	for _, t := range snap.Tracks {
		for _, entry := range t.Lessons {
			texts := []string{entry.Title}
			if l, ok := snap.Lesson(entry.ID); ok {
				texts = append(texts, l.Meta.Summary)
				for _, stage := range l.Stages {
					content.Walk(stage.Blocks, func(b content.Block) { texts = append(texts, blockTexts(b)...) })
				}
			}
			for i, text := range texts {
				if snippet, ok := match(text, q); ok {
					hit := Hit{entry.ID, entry.Title, t.Title, snippet}
					if i == 0 {
						hits = append(hits, hit)
					} else {
						inText = append(inText, hit)
					}
					break
				}
			}
		}
	}
	hits = append(hits, inText...)
	return hits[:min(len(hits), maxHits)]
}

func blockTexts(b content.Block) []string {
	switch x := b.(type) {
	case *content.TextBlock:
		return []string{x.Text}
	case *content.ListBlock:
		return x.Items
	case *content.TableBlock:
		out := []string{strings.Join(x.Header, " · ")}
		for _, r := range x.Rows {
			out = append(out, strings.Join(r, " · "))
		}
		return out
	case *content.CodeBlock:
		return []string{x.Text}
	case *content.PredictBlock:
		return []string{x.Q} // why would spoil the guess
	case *content.EmbedBlock:
		return []string{x.Task}
	case *content.PitfallBlock:
		return []string{x.Title}
	case *content.MonsportBlock:
		return []string{x.Path}
	}
	return nil
}

func match(text, q string) (string, bool) {
	folded := fold(text)
	at := strings.Index(folded, q)
	if at < 0 {
		return "", false
	}
	runes := []rune(text)
	start := utf8.RuneCountInString(folded[:at])
	from, to := max(start-40, 0), min(start+utf8.RuneCountInString(q)+60, len(runes))
	snippet := strings.Join(strings.Fields(string(runes[from:to])), " ")
	if from > 0 {
		snippet = "… " + snippet
	}
	if to < len(runes) {
		snippet += " …"
	}
	return snippet, true
}
