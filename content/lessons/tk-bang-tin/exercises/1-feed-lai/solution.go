package exercise

import "slices"

type Post struct {
	Author  int
	Pushed  bool
	Deleted bool
}

type Service struct {
	BigAt   int
	follows map[int]map[int]bool // follows[user][author]
	posts   map[int]*Post
	inbox   map[int][]int
}

func New(bigAt int) *Service {
	return &Service{BigAt: bigAt, follows: map[int]map[int]bool{}, posts: map[int]*Post{}, inbox: map[int][]int{}}
}

func (s *Service) Follow(user, author int) {
	if s.follows[user] == nil {
		s.follows[user] = map[int]bool{}
	}
	s.follows[user][author] = true
}

func (s *Service) Unfollow(user, author int) { delete(s.follows[user], author) }

func (s *Service) Delete(id int) {
	if p := s.posts[id]; p != nil {
		p.Deleted = true
	}
}

func (s *Service) followers(author int) []int {
	var out []int
	for user, f := range s.follows {
		if f[author] {
			out = append(out, user)
		}
	}
	return out
}

func (s *Service) Publish(author, id int) {
	readers := s.followers(author)
	push := len(readers) < s.BigAt
	s.posts[id] = &Post{Author: author, Pushed: push}
	s.inbox[author] = append(s.inbox[author], id)
	if !push {
		return
	}
	for _, u := range readers {
		s.inbox[u] = append(s.inbox[u], id)
	}
}

func (s *Service) Page(user, before, limit int) []int {
	seen := map[int]bool{}
	var ids []int
	add := func(id int) {
		p := s.posts[id]
		if seen[id] || p.Deleted || (before != 0 && id >= before) {
			return
		}
		if p.Author != user && !s.follows[user][p.Author] {
			return
		}
		seen[id] = true
		ids = append(ids, id)
	}
	for _, id := range s.inbox[user] {
		add(id)
	}
	for id, p := range s.posts {
		if !p.Pushed {
			add(id)
		}
	}
	slices.SortFunc(ids, func(a, b int) int { return b - a })
	return ids[:min(limit, len(ids))]
}
