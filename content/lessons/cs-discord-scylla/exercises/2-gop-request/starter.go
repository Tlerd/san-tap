package exercise

type Group struct{}

// Do hiện chưa gộp gì: mỗi người gọi là một query.
func (g *Group) Do(key string, fn func() (string, error)) (string, error) {
	return fn()
}
