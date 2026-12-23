package content

import (
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestLibraryReloads(t *testing.T) {
	dir := t.TempDir()
	if err := os.CopyFS(dir, os.DirFS("../../../content")); err != nil {
		t.Fatal(err)
	}
	now := time.Now()
	lib := NewLibrary(dir, func() time.Time { return now }, slog.New(slog.NewTextHandler(io.Discard, nil)))
	open := func() bool {
		_, ok := lib.Snapshot().Lesson("transaction")
		return ok
	}
	if !open() {
		t.Fatal("exemplar must load")
	}
	quiz := filepath.Join(LessonDir(dir, "transaction"), "quiz.json")
	good, err := os.ReadFile(quiz)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(quiz, []byte("["), 0o600); err != nil {
		t.Fatal(err)
	}
	if !open() {
		t.Fatal("must not look at the disk twice within a second")
	}
	now = now.Add(time.Second)
	if open() || len(lib.Snapshot().Tracks) == 0 {
		t.Fatal("a broken lesson is unavailable, the catalog stays")
	}
	if err := os.WriteFile(quiz, good, 0o600); err != nil {
		t.Fatal(err)
	}
	now = now.Add(time.Second)
	if !open() {
		t.Fatal("a fixed lesson must come back")
	}
}
