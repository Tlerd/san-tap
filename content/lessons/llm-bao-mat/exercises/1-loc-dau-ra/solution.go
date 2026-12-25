package exercise

import (
	"net/url"
	"regexp"
	"strings"
)

var (
	image = regexp.MustCompile(`!\[([^\]]*)\]\([^)]*\)`)
	link  = regexp.MustCompile(`\[([^\]]*)\]\(([^)]*)\)`)
)

func Clean(text string, allowed []string) string {
	text = strings.ReplaceAll(text, "<", "&lt;")
	text = image.ReplaceAllString(text, "$1")
	return link.ReplaceAllStringFunc(text, func(m string) string {
		p := link.FindStringSubmatch(m)
		if safe(p[2], allowed) {
			return m
		}
		return p[1]
	})
}

func safe(raw string, allowed []string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil {
		return false
	}
	for _, host := range allowed {
		if strings.EqualFold(u.Hostname(), host) {
			return true
		}
	}
	return false
}
