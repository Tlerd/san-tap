package exercise

import "sort"

// Layer là một lớp file: đường dẫn -> nội dung.
type Layer map[string]string

type Container struct {
	image    []Layer // chỉ đọc, dùng chung giữa các container
	upper    Layer
	whiteout map[string]bool
}

func NewContainer(image []Layer) *Container {
	return &Container{image: image, upper: Layer{}, whiteout: map[string]bool{}}
}

func (c *Container) Read(path string) (string, bool) {
	if c.whiteout[path] {
		return "", false
	}
	if v, ok := c.upper[path]; ok {
		return v, true
	}
	for i := len(c.image) - 1; i >= 0; i-- {
		if v, ok := c.image[i][path]; ok {
			return v, true
		}
	}
	return "", false
}

func (c *Container) Write(path, data string) {
	delete(c.whiteout, path)
	c.upper[path] = data
}

func (c *Container) Delete(path string) bool {
	if _, ok := c.Read(path); !ok {
		return false
	}
	delete(c.upper, path)
	c.whiteout[path] = true
	return true
}

func (c *Container) List() []string {
	seen := map[string]bool{}
	for _, l := range append([]Layer{c.upper}, c.image...) {
		for p := range l {
			if !c.whiteout[p] {
				seen[p] = true
			}
		}
	}
	out := make([]string, 0, len(seen))
	for p := range seen {
		out = append(out, p)
	}
	sort.Strings(out)
	return out
}
