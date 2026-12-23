package exercise

import "sync"

type entry struct {
	value   string
	version int
	dead    bool
}

type Cache struct {
	mu    sync.Mutex
	items map[string]entry
}

func NewCache() *Cache { return &Cache{items: map[string]entry{}} }

func (c *Cache) Get(key string) (string, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	e, ok := c.items[key]
	if !ok || e.dead {
		return "", false
	}
	return e.value, true
}

func (c *Cache) put(key string, next entry) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	if e, ok := c.items[key]; ok && next.version < e.version {
		return false
	}
	c.items[key] = next
	return true
}

func (c *Cache) SetIfNewer(key, value string, version int) bool {
	return c.put(key, entry{value: value, version: version})
}

func (c *Cache) Invalidate(key string, version int) {
	c.put(key, entry{version: version, dead: true})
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
