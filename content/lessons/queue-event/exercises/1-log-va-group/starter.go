package exercise

type Event struct{ Key, Value string }

type Broker struct {
	partitions [][]Event
}

func NewBroker(partitions int) *Broker {
	return &Broker{partitions: make([][]Event, partitions)}
}

// Bản này là queue: mọi thứ vào partition 0, ai đọc trước thì lấy mất.
func (b *Broker) Publish(e Event) (partition, offset int) {
	b.partitions[0] = append(b.partitions[0], e)
	return 0, len(b.partitions[0]) - 1
}

func (b *Broker) Fetch(group string, p int) (e Event, offset int, ok bool) {
	if len(b.partitions[p]) == 0 {
		return Event{}, 0, false
	}
	e = b.partitions[p][0]
	b.partitions[p] = b.partitions[p][1:]
	return e, 0, true
}

func (b *Broker) Commit(group string, p, offset int) {}

func (b *Broker) Lag(group string) []int {
	out := make([]int, len(b.partitions))
	for p, log := range b.partitions {
		out[p] = len(log)
	}
	return out
}

func Assign(consumers []string, partitions int) map[string][]int {
	out := map[string][]int{}
	for _, c := range consumers {
		for p := range partitions {
			out[c] = append(out[c], p)
		}
	}
	return out
}
