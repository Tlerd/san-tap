package exercise

type Change struct {
	Version string
	Down    func(map[string]any)
}

type Gateway struct {
	Latest  string
	Changes []Change
	pins    map[string]string
}

// Render hiện luôn trả dạng mới nhất.
func (g *Gateway) Render(account, header string, latest map[string]any) map[string]any {
	return latest
}
