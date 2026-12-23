package exercise

import "sort"

// Layer là một lớp file: đường dẫn -> nội dung.
type Layer map[string]string

type Container struct {
	image []Layer // chỉ đọc, dùng chung giữa các container
}

func NewContainer(image []Layer) *Container {
	return &Container{image: image}
}

// Read đang chỉ nhìn layer trên cùng.
func (c *Container) Read(path string) (string, bool) {
	v, ok := c.image[len(c.image)-1][path]
	return v, ok
}

// Write đang ghi thẳng vào image. Container khác sẽ thấy gì?
func (c *Container) Write(path, data string) {
	c.image[len(c.image)-1][path] = data
}

func (c *Container) Delete(path string) bool {
	// TODO
	return false
}

func (c *Container) List() []string {
	var out []string
	// TODO
	sort.Strings(out)
	return out
}
