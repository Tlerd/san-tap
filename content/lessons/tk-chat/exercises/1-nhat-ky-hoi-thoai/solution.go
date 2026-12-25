package exercise

import (
	"slices"
	"sync"
)

type Message struct {
	Seq    int
	Sender string
	Text   string
}

type sendKey struct{ sender, clientID string }

type Conversation struct {
	mu   sync.Mutex
	log  []Message
	sent map[sendKey]int
	read map[string]int
}

func NewConversation() *Conversation {
	return &Conversation{sent: map[sendKey]int{}, read: map[string]int{}}
}

func (c *Conversation) Send(clientID, sender, text string) (Message, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	key := sendKey{sender, clientID}
	if seq, ok := c.sent[key]; ok {
		return c.log[seq-1], false
	}
	m := Message{Seq: len(c.log) + 1, Sender: sender, Text: text}
	c.log = append(c.log, m)
	c.sent[key] = m.Seq
	return m, true
}

func (c *Conversation) Since(seq, limit int) []Message {
	c.mu.Lock()
	defer c.mu.Unlock()
	from := min(max(seq, 0), len(c.log))
	rest := c.log[from:]
	return slices.Clone(rest[:min(max(limit, 0), len(rest))])
}

func (c *Conversation) MarkRead(user string, seq int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.read[user] = max(c.read[user], min(seq, len(c.log)))
}

func (c *Conversation) Unread(user string) int {
	c.mu.Lock()
	defer c.mu.Unlock()
	n := 0
	for _, m := range c.log[c.read[user]:] {
		if m.Sender != user {
			n++
		}
	}
	return n
}
