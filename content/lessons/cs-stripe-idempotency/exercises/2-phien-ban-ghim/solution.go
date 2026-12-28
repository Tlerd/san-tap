package exercise

import (
	"maps"
	"slices"
	"strings"
)

type Change struct {
	Version string
	Down    func(map[string]any)
}

type Gateway struct {
	Latest  string
	Changes []Change
	pins    map[string]string
}

func (g *Gateway) target(account, header string) string {
	if header != "" {
		return header
	}
	if v, ok := g.pins[account]; ok {
		return v
	}
	if g.pins == nil {
		g.pins = map[string]string{}
	}
	g.pins[account] = g.Latest
	return g.Latest
}

func (g *Gateway) Render(account, header string, latest map[string]any) map[string]any {
	target := g.target(account, header)
	changes := slices.Clone(g.Changes)
	slices.SortFunc(changes, func(a, b Change) int { return strings.Compare(b.Version, a.Version) })
	out := maps.Clone(latest)
	for _, c := range changes {
		if c.Version > target {
			c.Down(out)
		}
	}
	return out
}
