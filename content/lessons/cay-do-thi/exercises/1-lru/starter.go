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
	return "", false
}

func (c *Cache) Put(key, value string) {}

func (c *Cache) Len() int { return c.order.Len() }
