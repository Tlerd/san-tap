package exercise

import "hash/fnv"

type Event struct{ Key, Value string }

type Broker struct {
	partitions [][]Event
	committed  map[string][]int // group -> vị trí đọc tiếp của từng partition
}

func NewBroker(partitions int) *Broker {
	return &Broker{partitions: make([][]Event, partitions), committed: map[string][]int{}}
}

func (b *Broker) Publish(e Event) (partition, offset int) {
	h := fnv.New32a()
	h.Write([]byte(e.Key))
	p := int(h.Sum32() % uint32(len(b.partitions)))
	b.partitions[p] = append(b.partitions[p], e)
	return p, len(b.partitions[p]) - 1
}

func (b *Broker) positions(group string) []int {
	if b.committed[group] == nil {
		b.committed[group] = make([]int, len(b.partitions))
	}
	return b.committed[group]
}

func (b *Broker) Fetch(group string, p int) (e Event, offset int, ok bool) {
	at := b.positions(group)[p]
	if at >= len(b.partitions[p]) {
		return Event{}, 0, false
	}
	return b.partitions[p][at], at, true
}

func (b *Broker) Commit(group string, p, offset int) {
	next := b.positions(group)
	next[p] = max(next[p], offset+1)
}

func (b *Broker) Lag(group string) []int {
	next := b.positions(group)
	out := make([]int, len(b.partitions))
	for p, log := range b.partitions {
		out[p] = len(log) - next[p]
	}
	return out
}

func Assign(consumers []string, partitions int) map[string][]int {
	out := map[string][]int{}
	if len(consumers) == 0 {
		return out
	}
	for p := range partitions {
		c := consumers[p%len(consumers)]
		out[c] = append(out[c], p)
	}
	return out
}
