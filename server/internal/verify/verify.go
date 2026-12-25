// Package verify checks that a lesson folder is complete and that its exercises
// really work with the judge.
package verify

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"

	"santap/internal/content"
	"santap/internal/judge"
)

// Runner is the part of the judge that verify needs.
type Runner interface {
	Run(ctx context.Context, req judge.Request) (judge.Result, error)
}

type Verifier struct {
	ContentDir  string
	MonsportDir string // the monsport path check is skipped when it is missing
	Runner      Runner
	Parallel    int // exercises at once, default 6
}

// Lessons returns one line per finding, in lesson order. No ids means every
// lesson folder that exists.
func (v *Verifier) Lessons(ctx context.Context, ids ...string) ([]string, error) {
	tracks, err := content.LoadTracks(v.ContentDir)
	if err != nil {
		return lines(err), nil
	}
	known, sims, scenes := map[string]bool{}, map[string]bool{}, map[string]bool{}
	listed := map[string][]string{}
	for _, t := range tracks {
		for _, l := range t.Lessons {
			known[l.ID] = true
			for _, s := range l.Sims {
				sims[s] = true
				listed[l.ID] = append(listed[l.ID], embedKey("sim", s))
			}
			for _, s := range l.Scenes {
				scenes[s] = true
				listed[l.ID] = append(listed[l.ID], embedKey("scene", s))
			}
		}
	}
	var pathFindings []string
	if _, err := content.LoadPaths(v.ContentDir, tracks); err != nil {
		pathFindings = lines(err)
	}
	if len(ids) == 0 {
		entries, err := os.ReadDir(filepath.Join(v.ContentDir, "lessons"))
		if err != nil && !errors.Is(err, fs.ErrNotExist) {
			return nil, err
		}
		for _, e := range entries {
			if e.IsDir() {
				ids = append(ids, e.Name())
			}
		}
	}

	parallel := v.Parallel
	if parallel <= 0 {
		parallel = 6
	}
	slots := make(chan struct{}, parallel)
	var wg sync.WaitGroup
	findings := make([][]string, len(ids))
	perExercise := make([][][]string, len(ids))
	for i, id := range ids {
		report := func(file, format string, args ...any) {
			if !strings.Contains(filepath.Base(file), ":") {
				file = at(file, 1)
			}
			findings[i] = append(findings[i], file+": "+fmt.Sprintf(format, args...))
		}
		dir := content.LessonDir(v.ContentDir, id)
		if _, err := os.Stat(dir); err != nil {
			report(dir, "lesson folder does not exist")
			continue
		}
		if !known[id] {
			report(dir, "lesson %q is not listed in tracks.json", id)
		}
		lesson, err := content.LoadLesson(v.ContentDir, id)
		if err != nil {
			findings[i] = append(findings[i], lines(err)...)
			continue
		}
		v.structure(lesson, sims, scenes, listed[lesson.ID], report)

		perExercise[i] = make([][]string, len(lesson.Exercises))
		for n := range lesson.Exercises {
			wg.Add(1)
			slots <- struct{}{}
			go func() {
				defer wg.Done()
				defer func() { <-slots }()
				perExercise[i][n] = v.exercise(ctx, filepath.Join(dir, "exercises", lesson.Exercises[n].ID), &lesson.Exercises[n])
			}()
		}
	}
	wg.Wait()

	all := pathFindings
	for i := range ids {
		all = append(all, findings[i]...)
		for _, f := range perExercise[i] {
			all = append(all, f...)
		}
	}
	return all, ctx.Err()
}

func at(file string, line int) string { return fmt.Sprintf("%s:%d", file, line) }

// lines splits a joined error into one finding per line.
func lines(err error) []string { return strings.Split(err.Error(), "\n") }

func embedKey(kind, id string) string { return fmt.Sprintf("%s %q", kind, id) }

func (v *Verifier) structure(l *content.Lesson, sims, scenes map[string]bool, listed []string, report func(file, format string, args ...any)) {
	dir := content.LessonDir(v.ContentDir, l.ID)
	md := filepath.Join(dir, "lesson.md")
	_, err := os.Stat(v.MonsportDir)
	checkPaths := v.MonsportDir != "" && err == nil

	count := map[string]int{}
	embedded := map[string]bool{}
	for _, stage := range l.Stages {
		content.Walk(stage.Blocks, func(b content.Block) {
			count[b.BlockType()]++
			add := func(line int, format string, args ...any) {
				report(at(md, line), format, args...)
			}
			switch x := b.(type) {
			case *content.EmbedBlock:
				embedded[embedKey(x.Type, x.ID)] = true
				known := sims
				if x.Type == "scene" {
					known = scenes
				}
				if !known[x.ID] {
					add(x.Line, "unknown %s id %q (see tracks.json)", x.Type, x.ID)
				}
			case *content.ParsonsBlock:
				if n := len(x.Lines); n < 5 || n > 9 {
					add(x.Line, "parsons needs 5 to 9 lines, has %d", n)
				}
			case *content.MonsportBlock:
				clean := filepath.FromSlash(x.Path)
				if !filepath.IsLocal(clean) {
					add(x.Line, "monsport path %q must be relative to the repo", x.Path)
				} else if checkPaths {
					if _, err := os.Stat(filepath.Join(v.MonsportDir, clean)); err != nil {
						add(x.Line, "monsport path %q does not exist under %s", x.Path, v.MonsportDir)
					}
				}
			}
		})
	}
	for _, need := range []string{"predict", "walk", "parsons", "monsport"} {
		if count[need] == 0 {
			report(md, "needs at least one :::%s block", need)
		}
	}
	if count["sim"]+count["scene"] == 0 {
		report(md, "needs at least one :::sim or :::scene block")
	}
	for _, want := range listed {
		if !embedded[want] {
			report(md, "tracks.json lists %s, but no block embeds it", want)
		}
	}
	if count["key"] > 2 {
		report(md, "at most 2 :::key blocks, found %d", count["key"])
	}
	if n := len(l.Quiz); n < 5 {
		report(filepath.Join(dir, "quiz.json"), "needs at least 5 items, has %d", n)
	}
	if n := len(l.Cards); n < 4 {
		report(filepath.Join(dir, "cards.json"), "needs at least 4 cards, has %d", n)
	}
	for _, ex := range l.Exercises {
		if len(ex.Hints) != 3 {
			report(filepath.Join(dir, "exercises", ex.ID, "exercise.json"), "needs exactly 3 hints, has %d", len(ex.Hints))
		}
	}
}

func (v *Verifier) exercise(ctx context.Context, dir string, ex *content.Exercise) []string {
	var findings []string
	for _, variant := range []string{"solution", "starter"} {
		code := ex.Solution
		if variant == "starter" {
			code = ex.Starter
		}
		res, err := v.Runner.Run(ctx, judge.Request{Kind: ex.Kind, File: ex.File, Code: code, Check: ex.Check, Solution: ex.Solution})
		report := func(format string, args ...any) {
			findings = append(findings, fmt.Sprintf("%s:1: %s %s", dir, variant, oneLine(fmt.Sprintf(format, args...))))
		}
		switch {
		case err != nil:
			report("cannot be judged: %v", err)
			return findings
		case res.CompileError != nil:
			report("does not compile: %s", *res.CompileError)
		case variant == "solution" && !res.Passed:
			report("must pass but fails: %s", failures(res))
		case variant == "starter" && res.Passed:
			report("must fail but passes")
		}
	}
	return findings
}

func failures(res judge.Result) string {
	var out []string
	for _, t := range res.Tests {
		if !t.Passed {
			out = append(out, t.Name+": "+t.Message)
		}
	}
	if res.TimedOut {
		out = append(out, "timed out")
	}
	if len(out) == 0 {
		out = []string{"no test ran; output: " + res.Output}
	}
	slices.Sort(out)
	return strings.Join(out, "; ")
}

// oneLine keeps a finding on one line of limited length.
func oneLine(s string) string {
	s = strings.Join(strings.Fields(s), " ")
	if r := []rune(s); len(r) > 500 {
		s = string(r[:500]) + "..."
	}
	return s
}
