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
	d := map[string]string{}
	for _, part := range strings.Split(cacheControl, ",") {
		name, value, _ := strings.Cut(strings.TrimSpace(part), "=")
		d[strings.ToLower(name)] = value
	}
	has := func(name string) bool { _, ok := d[name]; return ok }
	seconds := func(name string) time.Duration {
		n, _ := strconv.Atoi(d[name])
		return time.Duration(n) * time.Second
	}

	if has("no-store") || has("private") || strings.TrimSpace(vary) == "*" {
		return Policy{}
	}
	if !has("max-age") && !has("s-maxage") {
		return Policy{}
	}
	if hasAuth && !has("public") && !has("s-maxage") && !has("must-revalidate") {
		return Policy{}
	}
	if has("no-cache") {
		return Policy{Store: true}
	}
	p := Policy{Store: true, TTL: seconds("max-age")}
	if has("s-maxage") {
		p.TTL = seconds("s-maxage")
	}
	if !has("s-maxage") && !has("must-revalidate") && !has("proxy-revalidate") {
		p.Stale = seconds("stale-while-revalidate")
	}
	return p
}
