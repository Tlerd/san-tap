package exercise

type Group struct {
	OnWait func() // gọi khi một request phải chờ lượt đang chạy
}

// Bản này ai hỏi cũng tự đi nạp.
func (g *Group) Do(key string, fn func() (string, error)) (string, error) {
	return fn()
}
