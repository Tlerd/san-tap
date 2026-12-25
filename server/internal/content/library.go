package content

import (
	"fmt"
	"hash/fnv"
	"io/fs"
	"log/slog"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// Snapshot is the content at one moment. Treat it as read only.
type Snapshot struct {
	Tracks  []Track
	Paths   []Path
	lessons map[string]*Lesson
}

// Lesson returns a lesson only when it is listed in tracks.json and parses.
func (s *Snapshot) Lesson(id string) (*Lesson, bool) {
	l, ok := s.lessons[id]
	return l, ok
}

// Find returns the syllabus entry of a lesson and its track.
func (s *Snapshot) Find(id string) (Track, LessonEntry, bool) {
	for _, t := range s.Tracks {
		for _, l := range t.Lessons {
			if l.ID == id {
				return t, l, true
			}
		}
	}
	return Track{}, LessonEntry{}, false
}

type cached struct {
	stamp  uint64
	lesson *Lesson // nil when the folder is broken
}

// Library reloads content when files change.
type Library struct {
	dir string
	now func() time.Time
	log *slog.Logger

	mu      sync.Mutex
	checked time.Time
	snap    *Snapshot
	cache   map[string]cached
}

func NewLibrary(dir string, now func() time.Time, log *slog.Logger) *Library {
	return &Library{dir: dir, now: now, log: log, snap: &Snapshot{Paths: []Path{}}, cache: map[string]cached{}}
}

// Snapshot returns the current content. It looks at the disk at most once a second.
func (l *Library) Snapshot() *Snapshot {
	l.mu.Lock()
	defer l.mu.Unlock()
	if now := l.now(); l.checked.IsZero() || now.Sub(l.checked) >= time.Second {
		l.checked = now
		l.reload()
	}
	return l.snap
}

func (l *Library) reload() {
	tracks, err := LoadTracks(l.dir)
	if err != nil {
		// Giữ bản cũ: tracks.json có thể đang được ghi dở.
		l.log.Error("cannot load tracks.json", "err", err)
		tracks = l.snap.Tracks
	}
	paths, err := LoadPaths(l.dir, tracks)
	if err != nil {
		l.log.Error("cannot load paths.json", "err", err)
		paths = l.snap.Paths
	}
	next := &Snapshot{Tracks: tracks, Paths: paths, lessons: map[string]*Lesson{}}
	for _, t := range tracks {
		for _, entry := range t.Lessons {
			dir := LessonDir(l.dir, entry.ID)
			if _, err := os.Stat(dir); err != nil {
				delete(l.cache, entry.ID)
				continue
			}
			stamp := dirStamp(dir)
			c, ok := l.cache[entry.ID]
			if !ok || c.stamp != stamp {
				lesson, err := LoadLesson(l.dir, entry.ID)
				if err != nil {
					l.log.Warn("broken lesson", "lesson", entry.ID, "err", err)
				}
				c = cached{stamp, lesson}
				l.cache[entry.ID] = c
			}
			if c.lesson != nil {
				next.lessons[entry.ID] = c.lesson
			}
		}
	}
	l.snap = next
}

// dirStamp changes when a file is added, removed, resized or touched.
func dirStamp(dir string) uint64 {
	h := fnv.New64a()
	_ = filepath.WalkDir(dir, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if info, err := d.Info(); err == nil && !d.IsDir() {
			fmt.Fprintln(h, path, info.Size(), info.ModTime().UnixNano())
		}
		return nil
	})
	return h.Sum64()
}
