package exercise

import (
	"cmp"
	"net/netip"
	"slices"
)

type RouteRow struct {
	Dest   netip.Prefix
	Target string
}

type Rule struct {
	Number   int
	Net      netip.Prefix
	From, To int // dải cổng
	Allow    bool
}

type SGRule struct {
	Net  netip.Prefix
	Port int
}

type Network struct {
	Routes []RouteRow // của subnet app
	ACLIn  []Rule     // của subnet database
	ACLOut []Rule     // của subnet database
	SG     []SGRule   // của database
}

type Conn struct {
	SrcIP   netip.Addr
	SrcPort int
	DstIP   netip.Addr
	DstPort int
}

func Route(routes []RouteRow, ip netip.Addr) string {
	best, target := -1, ""
	for _, r := range routes {
		if r.Dest.Contains(ip) && r.Dest.Bits() > best {
			best, target = r.Dest.Bits(), r.Target
		}
	}
	return target
}

func ACLAllows(rules []Rule, ip netip.Addr, port int) bool {
	sorted := slices.Clone(rules)
	slices.SortFunc(sorted, func(a, b Rule) int { return cmp.Compare(a.Number, b.Number) })
	for _, r := range sorted {
		if r.Net.Contains(ip) && r.From <= port && port <= r.To {
			return r.Allow
		}
	}
	return false
}

func Diagnose(n Network, c Conn) string {
	if Route(n.Routes, c.DstIP) == "" {
		return "route"
	}
	if !ACLAllows(n.ACLIn, c.SrcIP, c.DstPort) {
		return "acl-in"
	}
	if !slices.ContainsFunc(n.SG, func(r SGRule) bool { return r.Port == c.DstPort && r.Net.Contains(c.SrcIP) }) {
		return "sg"
	}
	if !ACLAllows(n.ACLOut, c.SrcIP, c.SrcPort) {
		return "acl-out"
	}
	return "ok"
}
