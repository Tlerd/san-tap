package exercise

import (
	"net/url"
	"regexp"
	"strings"
)

var link = regexp.MustCompile(`\[([^\]]*)\]\(([^)]*)\)`)

// Clean hiện chỉ xét chuỗi url có chứa tên miền cho phép.
func Clean(text string, allowed []string) string {
	return link.ReplaceAllStringFunc(text, func(m string) string {
		p := link.FindStringSubmatch(m)
		u, err := url.Parse(p[2])
		for _, host := range allowed {
			if err == nil && strings.Contains(u.String(), host) {
				return m
			}
		}
		return p[1]
	})
}
