package verify

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"santap/internal/judge"
)

// copyExemplar makes a content folder that holds only the exemplar lesson.
func copyExemplar(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	if err := os.CopyFS(dir, os.DirFS("../../../content")); err != nil {
		t.Fatal(err)
	}
	return dir
}

func edit(t *testing.T, path string, change func(string) string) {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(change(string(data))), 0o600); err != nil {
		t.Fatal(err)
	}
}

func TestFindings(t *testing.T) {
	dir := copyExemplar(t)
	lesson := filepath.Join(dir, "lessons", "transaction")
	edit(t, filepath.Join(lesson, "lesson.md"), func(s string) string {
		s = strings.Replace(s, ":::sim double-booking", ":::sim no-such-sim", 1)
		return strings.Replace(s, "apps/api/src/modules/bookings/booking-sync.ts", "apps/nope.ts", 1)
	})
	starter := filepath.Join(lesson, "exercises", "2-chen-khi-trong", "starter.sql")
	solution, err := os.ReadFile(filepath.Join(filepath.Dir(starter), "solution.sql"))
	if err != nil {
		t.Fatal(err)
	}
	edit(t, starter, func(string) string { return string(solution) })
	monsport := t.TempDir()

	v := &Verifier{ContentDir: dir, MonsportDir: monsport, Runner: judge.New(judge.Config{Concurrency: 6})}
	findings, err := v.Lessons(context.Background(), "transaction")
	if err != nil {
		t.Fatal(err)
	}
	got := strings.Join(findings, "\n")
	for _, want := range []string{`unknown sim id "no-such-sim"`, `tracks.json lists sim "double-booking", but no block embeds it`, `monsport path "apps/nope.ts" does not exist`, "starter must fail but passes"} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %q in:\n%s", want, got)
		}
	}
	if len(findings) != 4 {
		t.Errorf("want 4 findings:\n%s", got)
	}
}

func TestPathFindings(t *testing.T) {
	dir := copyExemplar(t)
	src := `{"paths":[{"id":"x","title":"X","summary":"s","steps":[{"title":"B","outcome":"o","lessons":["no-such-lesson"]}]}]}`
	if err := os.WriteFile(filepath.Join(dir, "paths.json"), []byte(src), 0o600); err != nil {
		t.Fatal(err)
	}
	v := &Verifier{ContentDir: dir, Runner: judge.New(judge.Config{Concurrency: 6})}
	findings, err := v.Lessons(context.Background(), "transaction")
	if err != nil {
		t.Fatal(err)
	}
	if got := strings.Join(findings, "\n"); !strings.Contains(got, `unknown lesson id "no-such-lesson"`) {
		t.Errorf("got:\n%s", got)
	}
}
