// Package store keeps the learner's work in SQLite. It implements learn.Store.
package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"time"

	_ "modernc.org/sqlite"

	"santap/internal/learn"
	"santap/internal/srs"
)

// migrations run in order. Never edit an old entry: add a new one.
var migrations = []string{
	`CREATE TABLE stage (lesson_id TEXT, stage TEXT, PRIMARY KEY (lesson_id, stage));
	 CREATE TABLE quiz (lesson_id TEXT PRIMARY KEY, best REAL NOT NULL);
	 CREATE TABLE note (lesson_id TEXT PRIMARY KEY, body TEXT NOT NULL, updated_at INTEGER NOT NULL);
	 CREATE TABLE exercise (
	   lesson_id TEXT, ex_id TEXT, draft TEXT, attempts INTEGER NOT NULL DEFAULT 0,
	   passed INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (lesson_id, ex_id));
	 CREATE TABLE card (
	   lesson_id TEXT, idx INTEGER, reps INTEGER NOT NULL, lapses INTEGER NOT NULL,
	   ease REAL NOT NULL, interval_days REAL NOT NULL, due_at INTEGER NOT NULL,
	   PRIMARY KEY (lesson_id, idx));
	 CREATE TABLE activity (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, lesson_id TEXT NOT NULL, kind TEXT NOT NULL);
	 CREATE INDEX activity_at ON activity (at);`,
}

type Store struct{ db *sql.DB }

var _ learn.Store = (*Store)(nil)

// Open creates the file and its tables when needed.
func Open(ctx context.Context, path string) (*Store, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, err
	}
	pragmas := url.Values{"_pragma": {"journal_mode(WAL)", "busy_timeout(5000)", "synchronous(NORMAL)"}}
	db, err := sql.Open("sqlite", path+"?"+pragmas.Encode())
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1) // một người dùng: một kết nối là đủ và không bao giờ bị SQLITE_BUSY
	s := &Store{db}
	if err := s.migrate(ctx); err != nil {
		db.Close()
		return nil, fmt.Errorf("migrate %s: %w", path, err)
	}
	return s, nil
}

func (s *Store) Close() error { return s.db.Close() }

func (s *Store) migrate(ctx context.Context) error {
	var version int
	if err := s.db.QueryRowContext(ctx, "PRAGMA user_version").Scan(&version); err != nil {
		return err
	}
	for i := version; i < len(migrations); i++ {
		err := s.tx(ctx, func(tx *sql.Tx) error {
			if _, err := tx.ExecContext(ctx, migrations[i]); err != nil {
				return err
			}
			_, err := tx.ExecContext(ctx, fmt.Sprintf("PRAGMA user_version = %d", i+1))
			return err
		})
		if err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) tx(ctx context.Context, work func(*sql.Tx) error) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err := work(tx); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *Store) exec(ctx context.Context, query string, args ...any) error {
	_, err := s.db.ExecContext(ctx, query, args...)
	return err
}

// each calls scan for every row of the query.
func (s *Store) each(ctx context.Context, query string, scan func(*sql.Rows) error) error {
	rows, err := s.db.QueryContext(ctx, query)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		if err := scan(rows); err != nil {
			return err
		}
	}
	return rows.Err()
}

func (s *Store) States(ctx context.Context) (map[string]*learn.LessonState, error) {
	states := map[string]*learn.LessonState{}
	of := func(id string) *learn.LessonState {
		if states[id] == nil {
			states[id] = &learn.LessonState{Marked: map[string]bool{}, Exercises: map[string]learn.ExerciseState{}}
		}
		return states[id]
	}
	err := errors.Join(
		s.each(ctx, "SELECT lesson_id, stage FROM stage", func(r *sql.Rows) error {
			var id, stage string
			err := r.Scan(&id, &stage)
			of(id).Marked[stage] = true
			return err
		}),
		s.each(ctx, "SELECT lesson_id, best FROM quiz", func(r *sql.Rows) error {
			var id string
			var best float64
			err := r.Scan(&id, &best)
			of(id).QuizBest = &best
			return err
		}),
		s.each(ctx, "SELECT lesson_id, body, updated_at FROM note", func(r *sql.Rows) error {
			var id, body string
			var at int64
			err := r.Scan(&id, &body, &at)
			of(id).Note, of(id).NoteAt = body, time.UnixMilli(at)
			return err
		}),
		s.each(ctx, "SELECT lesson_id, ex_id, draft, attempts, passed FROM exercise", func(r *sql.Rows) error {
			var id, ex string
			var es learn.ExerciseState
			err := r.Scan(&id, &ex, &es.Draft, &es.Attempts, &es.Passed)
			of(id).Exercises[ex] = es
			return err
		}),
	)
	return states, err
}

func (s *Store) SetStage(ctx context.Context, lessonID, stage string, done bool) error {
	if !done {
		return s.exec(ctx, "DELETE FROM stage WHERE lesson_id = ? AND stage = ?", lessonID, stage)
	}
	return s.exec(ctx, "INSERT OR IGNORE INTO stage (lesson_id, stage) VALUES (?, ?)", lessonID, stage)
}

func (s *Store) SaveQuizScore(ctx context.Context, lessonID string, score float64) error {
	return s.exec(ctx, `INSERT INTO quiz (lesson_id, best) VALUES (?, ?)
		ON CONFLICT (lesson_id) DO UPDATE SET best = max(best, excluded.best)`, lessonID, score)
}

func (s *Store) SaveNote(ctx context.Context, lessonID, text string, at time.Time) error {
	return s.exec(ctx, `INSERT INTO note (lesson_id, body, updated_at) VALUES (?, ?, ?)
		ON CONFLICT (lesson_id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at`,
		lessonID, text, at.UnixMilli())
}

func (s *Store) SaveDraft(ctx context.Context, lessonID, exID, code string) error {
	return s.exec(ctx, `INSERT INTO exercise (lesson_id, ex_id, draft) VALUES (?, ?, ?)
		ON CONFLICT (lesson_id, ex_id) DO UPDATE SET draft = excluded.draft`, lessonID, exID, code)
}

func (s *Store) RecordRun(ctx context.Context, lessonID, exID, code string, passed bool) error {
	return s.exec(ctx, `INSERT INTO exercise (lesson_id, ex_id, draft, attempts, passed) VALUES (?, ?, ?, 1, ?)
		ON CONFLICT (lesson_id, ex_id) DO UPDATE SET
		  draft = excluded.draft, attempts = attempts + 1, passed = max(passed, excluded.passed)`,
		lessonID, exID, code, passed)
}

func (s *Store) EnrollCards(ctx context.Context, lessonID string, count int, st srs.State) error {
	return s.tx(ctx, func(tx *sql.Tx) error {
		for i := range count {
			_, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO card
				(lesson_id, idx, reps, lapses, ease, interval_days, due_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
				lessonID, i, st.Reps, st.Lapses, st.Ease, st.IntervalDays, st.DueAt.UnixMilli())
			if err != nil {
				return err
			}
		}
		return nil
	})
}

func (s *Store) Cards(ctx context.Context) ([]learn.CardState, error) {
	var cards []learn.CardState
	err := s.each(ctx, "SELECT lesson_id, idx, reps, lapses, ease, interval_days, due_at FROM card ORDER BY due_at, lesson_id, idx",
		func(r *sql.Rows) error {
			var c learn.CardState
			var due int64
			err := r.Scan(&c.LessonID, &c.Index, &c.Reps, &c.Lapses, &c.Ease, &c.IntervalDays, &due)
			c.DueAt = time.UnixMilli(due)
			cards = append(cards, c)
			return err
		})
	return cards, err
}

func (s *Store) UpdateCard(ctx context.Context, lessonID string, index int, change func(srs.State) srs.State) (srs.State, error) {
	var st srs.State
	err := s.tx(ctx, func(tx *sql.Tx) error {
		var due int64
		err := tx.QueryRowContext(ctx, `SELECT reps, lapses, ease, interval_days, due_at FROM card
			WHERE lesson_id = ? AND idx = ?`, lessonID, index).
			Scan(&st.Reps, &st.Lapses, &st.Ease, &st.IntervalDays, &due)
		if errors.Is(err, sql.ErrNoRows) {
			return learn.ErrNotFound
		}
		if err != nil {
			return err
		}
		st.DueAt = time.UnixMilli(due)
		st = change(st)
		_, err = tx.ExecContext(ctx, `UPDATE card SET reps = ?, lapses = ?, ease = ?, interval_days = ?, due_at = ?
			WHERE lesson_id = ? AND idx = ?`,
			st.Reps, st.Lapses, st.Ease, st.IntervalDays, st.DueAt.UnixMilli(), lessonID, index)
		return err
	})
	return st, err
}

func (s *Store) AddActivity(ctx context.Context, lessonID, kind string, at time.Time) error {
	return s.exec(ctx, "INSERT INTO activity (at, lesson_id, kind) VALUES (?, ?, ?)", at.UnixMilli(), lessonID, kind)
}

func (s *Store) Activity(ctx context.Context) ([]learn.Event, error) {
	var events []learn.Event
	err := s.each(ctx, "SELECT lesson_id, at FROM activity ORDER BY at, id", func(r *sql.Rows) error {
		var e learn.Event
		var at int64
		err := r.Scan(&e.LessonID, &at)
		e.At = time.UnixMilli(at)
		events = append(events, e)
		return err
	})
	return events, err
}
