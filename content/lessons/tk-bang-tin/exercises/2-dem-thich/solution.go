package exercise

import "sync"

type key struct{ user, post int }

type Counter struct {
	mu      sync.Mutex
	liked   map[key]bool
	pending map[int]int
}

func New() *Counter { return &Counter{liked: map[key]bool{}, pending: map[int]int{}} }

func (c *Counter) Like(user, post int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if k := (key{user, post}); !c.liked[k] {
		c.liked[k] = true
		c.pending[post]++
	}
}

func (c *Counter) Unlike(user, post int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if k := (key{user, post}); c.liked[k] {
		delete(c.liked, k)
		c.pending[post]--
	}
}

func (c *Counter) Flush(write func(post, delta int) error) error {
	c.mu.Lock()
	batch := c.pending
	c.pending = map[int]int{}
	c.mu.Unlock()

	var first error
	for post, delta := range batch {
		if delta == 0 {
			continue
		}
		if err := write(post, delta); err != nil {
			c.mu.Lock()
			c.pending[post] += delta
			c.mu.Unlock()
			if first == nil {
				first = err
			}
		}
	}
	return first
}
