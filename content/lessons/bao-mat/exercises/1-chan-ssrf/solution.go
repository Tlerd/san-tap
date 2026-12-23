package exercise

import (
	"errors"
	"net/netip"
	"net/url"
)

var ErrBlocked = errors.New("URL không được phép")

type Resolver func(host string) ([]netip.Addr, error)

var extraBlocked = []netip.Prefix{
	netip.MustParsePrefix("0.0.0.0/8"),
	netip.MustParsePrefix("100.64.0.0/10"),
}

func isPublic(ip netip.Addr) bool {
	ip = ip.Unmap()
	if !ip.IsGlobalUnicast() || ip.IsPrivate() {
		return false
	}
	for _, p := range extraBlocked {
		if p.Contains(ip) {
			return false
		}
	}
	return true
}

func Check(raw string, resolve Resolver) (netip.AddrPort, error) {
	none := netip.AddrPort{}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Hostname() == "" {
		return none, ErrBlocked
	}
	if p := u.Port(); p != "" && p != "443" {
		return none, ErrBlocked
	}
	var ips []netip.Addr
	if ip, err := netip.ParseAddr(u.Hostname()); err == nil {
		ips = []netip.Addr{ip}
	} else if ips, err = resolve(u.Hostname()); err != nil || len(ips) == 0 {
		return none, ErrBlocked
	}
	for _, ip := range ips {
		if !isPublic(ip) {
			return none, ErrBlocked
		}
	}
	return netip.AddrPortFrom(ips[0].Unmap(), 443), nil
}
