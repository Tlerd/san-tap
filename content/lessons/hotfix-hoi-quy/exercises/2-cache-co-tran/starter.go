package exercise

import "sync"

type Cache struct {
	mu   sync.Mutex
	max  int
	data map[string]string
}

func NewCache(max int) *Cache {
	return &Cache{max: max, data: map[string]string{}}
}

func (c *Cache) Get(key string, load func(string) string) string {
	c.mu.Lock()
	defer c.mu.Unlock()
	if v, ok := c.data[key]; ok {
		return v
	}
	v := load(key)
	c.data[key] = v
	return v
}

func (c *Cache) Len() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return len(c.data)
}
