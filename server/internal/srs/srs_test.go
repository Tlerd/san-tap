package srs

import (
	"testing"
	"time"
)

var now = time.Date(2026, 3, 1, 9, 0, 0, 0, time.UTC)

func TestSchedule(t *testing.T) {
	s := New(now)
	if !s.DueAt.Equal(now) {
		t.Fatal("new card must be due now")
	}
	again := Review(s, Again, now)
	if got := again.DueAt.Sub(now); got != 10*time.Minute {
		t.Fatalf("grade 1: %v", got)
	}
	var days []float64
	for range 4 {
		s = Review(s, Good, now)
		days = append(days, s.IntervalDays)
	}
	for i, want := range []float64{1, 3, 8, 20} {
		if days[i] != want {
			t.Fatalf("good intervals %v", days)
		}
	}
	hard, good, easy := Review(s, Hard, now), Review(s, Good, now), Review(s, Easy, now)
	if !(hard.IntervalDays < good.IntervalDays && good.IntervalDays < easy.IntervalDays) {
		t.Fatalf("%v %v %v", hard.IntervalDays, good.IntervalDays, easy.IntervalDays)
	}
	if l := Review(s, Again, now); l.Reps != 0 || l.Lapses != 1 || l.Ease >= s.Ease {
		t.Fatalf("lapse: %+v", l)
	}
	for range 20 {
		s = Review(s, Again, now)
	}
	if s.Ease != 1.3 {
		t.Fatalf("ease floor: %v", s.Ease)
	}
}

func TestQueue(t *testing.T) {
	var items []Item
	add := func(group string, n int) {
		for i := range n {
			items = append(items, Item{Key: group, Group: group, DueAt: now.Add(time.Duration(len(items)+i) * time.Second)})
		}
	}
	add("a", 5)
	add("b", 3)
	add("c", 2)
	got := Queue(items, 40)
	if len(got) != 10 {
		t.Fatal(len(got))
	}
	for i := 1; i < len(got); i++ {
		if got[i].Group == got[i-1].Group {
			t.Fatalf("same lesson twice in a row: %+v", got)
		}
	}
	add("a", 60)
	if got := Queue(items, 40); len(got) != 40 {
		t.Fatal(len(got))
	}
}
