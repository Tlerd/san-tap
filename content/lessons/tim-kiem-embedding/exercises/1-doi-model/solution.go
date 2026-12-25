package exercise

import (
	"cmp"
	"math"
	"slices"
	"sync"
)

// Embedder là một model embedding. Vector của hai model khác nhau không so được.
type Embedder interface {
	Embed(text string) []float64
}

type Doc struct {
	ID, Text string
	VenueID  int // 0 là công khai
}

type versioned struct {
	doc     Doc
	version int
}

type entry struct {
	vec     []float64
	venueID int
}

type index struct {
	embedder Embedder
	entries  map[string]entry
}

type Service struct {
	mu                         sync.RWMutex
	seq                        int
	docs                       map[string]versioned
	active, building, previous *index
}

func newIndex(e Embedder) *index { return &index{e, map[string]entry{}} }

func NewService(e Embedder) *Service {
	return &Service{docs: map[string]versioned{}, active: newIndex(e)}
}

func (s *Service) indexes() []*index {
	var out []*index
	for _, i := range []*index{s.active, s.building, s.previous} {
		if i != nil {
			out = append(out, i)
		}
	}
	return out
}

func (s *Service) write(i *index, id string, version int) {
	s.mu.RLock()
	v, ok := s.docs[id]
	s.mu.RUnlock()
	if !ok || v.version != version {
		return
	}
	vec := i.embedder.Embed(v.doc.Text)
	s.mu.Lock()
	defer s.mu.Unlock()
	if now, ok := s.docs[id]; ok && now.version == version {
		i.entries[id] = entry{vec, v.doc.VenueID}
	}
}

func (s *Service) Upsert(d Doc) {
	s.mu.Lock()
	s.seq++
	version := s.seq
	s.docs[d.ID] = versioned{d, version}
	targets := s.indexes()
	// Bỏ bản cũ ngay, để quyền xem cũ không còn hiệu lực trong lúc embed.
	for _, i := range targets {
		delete(i.entries, d.ID)
	}
	s.mu.Unlock()
	for _, i := range targets {
		s.write(i, d.ID, version)
	}
}

func (s *Service) Delete(id string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.docs, id)
	for _, i := range s.indexes() {
		delete(i.entries, id)
	}
}

func (s *Service) Search(query string, venueID, k int) []string {
	s.mu.RLock()
	i := s.active
	s.mu.RUnlock()
	q := i.embedder.Embed(query)

	type hit struct {
		id    string
		score float64
	}
	s.mu.RLock()
	var hits []hit
	for id, e := range i.entries {
		if e.venueID != 0 && e.venueID != venueID {
			continue
		}
		hits = append(hits, hit{id, cosine(q, e.vec)})
	}
	s.mu.RUnlock()
	slices.SortFunc(hits, func(a, b hit) int { return cmp.Compare(b.score, a.score) })
	var out []string
	for _, h := range hits[:min(k, len(hits))] {
		out = append(out, h.id)
	}
	return out
}

func cosine(a, b []float64) float64 {
	var dot, na, nb float64
	for i := range a {
		dot += a[i] * b[i]
		na += a[i] * a[i]
		nb += b[i] * b[i]
	}
	if na == 0 || nb == 0 {
		return 0
	}
	return dot / math.Sqrt(na*nb)
}

func (s *Service) Reindex(e Embedder) {
	s.mu.Lock()
	i := newIndex(e)
	s.building = i
	snapshot := map[string]int{}
	for id, v := range s.docs {
		snapshot[id] = v.version
	}
	s.mu.Unlock()
	for id, version := range snapshot {
		s.write(i, id, version)
	}
}

func (s *Service) Switch() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.building == nil {
		return
	}
	s.previous, s.active, s.building = s.active, s.building, nil
}

func (s *Service) Rollback() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.previous == nil {
		return
	}
	s.active, s.previous = s.previous, s.active
}
