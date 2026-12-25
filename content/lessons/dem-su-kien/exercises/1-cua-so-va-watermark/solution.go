package exercise

const hour = 3600

type Event struct {
	ID string
	At int
}

type Counter struct {
	wait, maxAt int
	seen        map[string]bool
	counts      map[int]int
	late        map[int]int
}

func NewCounter(wait int) *Counter {
	return &Counter{wait: wait, seen: map[string]bool{}, counts: map[int]int{}, late: map[int]int{}}
}

func (c *Counter) closed(start int) bool { return start+hour <= c.maxAt-c.wait }

func (c *Counter) Add(e Event) {
	if c.seen[e.ID] {
		return
	}
	c.seen[e.ID] = true
	start := e.At - e.At%hour
	if c.closed(start) {
		c.late[start]++
	} else {
		c.counts[start]++
	}
	c.maxAt = max(c.maxAt, e.At)
}

func (c *Counter) Window(start int) (count, late int, closed bool) {
	return c.counts[start], c.late[start], c.closed(start)
}
