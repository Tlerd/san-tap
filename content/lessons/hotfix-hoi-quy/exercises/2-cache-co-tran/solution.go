package exercise

import "sync"

type Cache struct {
	mu    sync.Mutex
	max   int
	data  map[string]string
	order []string // khóa theo thứ tự được thêm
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
	if c.max <= 0 {
		return v
	}
	if len(c.data) >= c.max {
		delete(c.data, c.order[0])
		c.order = c.order[1:]
	}
	c.data[key] = v
	c.order = append(c.order, key)
	return v
}

func (c *Cache) Len() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return len(c.data)
}
