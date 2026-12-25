package exercise

import "sync"

type key struct{ user, post int }

type Counter struct {
	mu      sync.Mutex
	liked   map[key]bool
	pending map[int]int
}

func New() *Counter { return &Counter{liked: map[key]bool{}, pending: map[int]int{}} }

// Like hiện đếm mọi lần bấm.
func (c *Counter) Like(user, post int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.liked[key{user, post}] = true
	c.pending[post]++
}

func (c *Counter) Unlike(user, post int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.liked, key{user, post})
	c.pending[post]--
}

func (c *Counter) Flush(write func(post, delta int) error) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	for post, delta := range c.pending {
		_ = write(post, delta)
	}
	c.pending = map[int]int{}
	return nil
}
