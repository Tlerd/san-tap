package exercise

type Message struct {
	Seq    int
	Sender string
	Text   string
}

type Conversation struct {
	log  []Message
	read map[string]int
}

func NewConversation() *Conversation {
	return &Conversation{read: map[string]int{}}
}

// Bản ngây thơ: gửi lại là thêm tin, mốc đã xem bị gán đè.
func (c *Conversation) Send(clientID, sender, text string) (Message, bool) {
	m := Message{Seq: len(c.log) + 1, Sender: sender, Text: text}
	c.log = append(c.log, m)
	return m, true
}

func (c *Conversation) Since(seq, limit int) []Message {
	return c.log
}

func (c *Conversation) MarkRead(user string, seq int) {
	c.read[user] = seq
}

func (c *Conversation) Unread(user string) int {
	return len(c.log) - c.read[user]
}
