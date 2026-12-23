package exercise

import "sync"

type Cache struct {
	mu    sync.Mutex
	items map[string]string
}

func NewCache() *Cache { return &Cache{items: map[string]string{}} }

func (c *Cache) Get(key string) (string, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	v, ok := c.items[key]
	return v, ok
}

func (c *Cache) SetIfNewer(key, value string, version int) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.items[key] = value // chưa so version
	return true
}

func (c *Cache) Invalidate(key string, version int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.items, key)
}

// ReadThrough: trúng thì trả, trượt thì nạp từ database rồi ghi cache.
func ReadThrough(c *Cache, key string, load func() (string, int)) string {
	if v, ok := c.Get(key); ok {
		return v
	}
	v, version := load()
	c.SetIfNewer(key, v, version)
	return v
}
