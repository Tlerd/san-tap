package exercise

import "net/netip"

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
	for _, r := range routes {
		if r.Dest.Contains(ip) {
			return r.Target
		}
	}
	return ""
}

func ACLAllows(rules []Rule, ip netip.Addr, port int) bool {
	for _, r := range rules {
		if r.Allow && r.Net.Contains(ip) && r.From <= port && port <= r.To {
			return true
		}
	}
	return false
}

func Diagnose(n Network, c Conn) string {
	if !ACLAllows(n.ACLIn, c.SrcIP, c.DstPort) {
		return "acl-in"
	}
	return "ok"
}
