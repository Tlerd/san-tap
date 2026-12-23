package exercise

import (
	"errors"
	"net/netip"
	"net/url"
	"strings"
)

var ErrBlocked = errors.New("URL không được phép")

type Resolver func(host string) ([]netip.Addr, error)

func Check(raw string, resolve Resolver) (netip.AddrPort, error) {
	u, err := url.Parse(raw)
	if err != nil || strings.Contains(u.Host, "localhost") {
		return netip.AddrPort{}, ErrBlocked
	}
	ips, err := resolve(u.Hostname())
	if err != nil || len(ips) == 0 {
		return netip.AddrPort{}, ErrBlocked
	}
	return netip.AddrPortFrom(ips[0], 443), nil
}
