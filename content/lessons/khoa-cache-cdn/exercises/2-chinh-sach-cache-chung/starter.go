package exercise

import (
	"strconv"
	"strings"
	"time"
)

type Policy struct {
	Store      bool
	TTL, Stale time.Duration
}

// Decide quyết định một cache chung được làm gì với response 200.
func Decide(cacheControl, vary string, hasAuth bool) Policy {
	_, after, ok := strings.Cut(cacheControl, "max-age=")
	if !ok {
		return Policy{}
	}
	first, _, _ := strings.Cut(after, ",")
	n, _ := strconv.Atoi(strings.TrimSpace(first))
	return Policy{Store: true, TTL: time.Duration(n) * time.Second}
}
