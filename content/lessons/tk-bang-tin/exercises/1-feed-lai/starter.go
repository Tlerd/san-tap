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

// Publish hiện ghi sẵn cho mọi người theo dõi.
func (s *Service) Publish(author, id int) {
	s.posts[id] = &Post{Author: author}
	for _, u := range s.followers(author) {
		s.inbox[u] = append(s.inbox[u], id)
	}
}

// Page hiện cắt trang trước khi lọc.
func (s *Service) Page(user, before, limit int) []int {
	ids := slices.Clone(s.inbox[user])
	slices.Reverse(ids)
	ids = ids[:min(limit, len(ids))]
	return slices.DeleteFunc(ids, func(id int) bool { return s.posts[id].Deleted })
}
