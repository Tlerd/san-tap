package exercise

import "container/list"

type entry struct{ key, value string }

type Cache struct {
	cap   int
	order *list.List
	items map[string]*list.Element
}

func New(cap int) *Cache {
	return &Cache{cap: cap, order: list.New(), items: map[string]*list.Element{}}
}

func (c *Cache) Get(key string) (string, bool) {
	e, ok := c.items[key]
	if !ok {
		return "", false
	}
	c.order.MoveToFront(e)
	return e.Value.(*entry).value, true
}

func (c *Cache) Put(key, value string) {
	if e, ok := c.items[key]; ok {
		e.Value.(*entry).value = value
		c.order.MoveToFront(e)
		return
	}
	c.items[key] = c.order.PushFront(&entry{key, value})
	if c.order.Len() > c.cap {
		last := c.order.Back()
		c.order.Remove(last)
		delete(c.items, last.Value.(*entry).key)
	}
}

func (c *Cache) Len() int { return c.order.Len() }
