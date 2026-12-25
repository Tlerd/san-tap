package exercise

const hour = 3600

type Event struct {
	ID string
	At int
}

type Counter struct {
	counts  map[int]int
	late    map[int]int
	current int
}

func NewCounter(wait int) *Counter {
	return &Counter{counts: map[int]int{}, late: map[int]int{}}
}

// Add bản đầu: thấy giờ mới là chốt ngay giờ cũ.
func (c *Counter) Add(e Event) {
	start := e.At - e.At%hour
	if start < c.current {
		c.late[start]++
		return
	}
	c.current = start
	c.counts[start]++
}

func (c *Counter) Window(start int) (count, late int, closed bool) {
	return c.counts[start], c.late[start], start < c.current
}
