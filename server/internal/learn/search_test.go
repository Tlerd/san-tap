package learn

import (
	"fmt"
	"testing"

	"santap/internal/content"
)

type fixedLibrary struct{ snap *content.Snapshot }

func (f fixedLibrary) Snapshot() *content.Snapshot { return f.snap }

func TestSearchKeepsTitleHitsFirst(t *testing.T) {
	var lessons []content.LessonEntry
	for i := range maxHits + 5 {
		lessons = append(lessons, content.LessonEntry{ID: fmt.Sprint(i), Title: fmt.Sprint("Khoá ", i)})
	}
	lessons = append(lessons, content.LessonEntry{ID: "cuoi", Title: "Đặt sân"})
	snap := &content.Snapshot{Tracks: []content.Track{{Title: "T", Lessons: lessons}}}
	s := NewService(fixedLibrary{snap}, nil, nil, nil)
	if got := s.Search("khoa"); len(got) != maxHits {
		t.Fatalf("want %d hits, got %d", maxHits, len(got))
	}
	if got := s.Search("dat san"); len(got) != 1 || got[0].LessonID != "cuoi" {
		t.Fatalf("got %v", got)
	}
}
