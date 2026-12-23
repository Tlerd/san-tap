package exercise

import "sync"

type call struct {
	done chan struct{}
	val  string
	err  error
}

type Group struct {
	OnWait func() // gọi khi một request phải chờ lượt đang chạy

	mu    sync.Mutex
	calls map[string]*call
}

func (g *Group) Do(key string, fn func() (string, error)) (string, error) {
	g.mu.Lock()
	if c, ok := g.calls[key]; ok {
		g.mu.Unlock()
		if g.OnWait != nil {
			g.OnWait()
		}
		<-c.done
		return c.val, c.err
	}
	if g.calls == nil {
		g.calls = map[string]*call{}
	}
	c := &call{done: make(chan struct{})}
	g.calls[key] = c
	g.mu.Unlock()

	c.val, c.err = fn()

	g.mu.Lock()
	delete(g.calls, key)
	g.mu.Unlock()
	close(c.done)
	return c.val, c.err
}
