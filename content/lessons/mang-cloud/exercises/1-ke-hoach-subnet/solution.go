package exercise

import (
	"encoding/binary"
	"errors"
	"fmt"
	"net/netip"
)

func Usable(prefix, cloud string) (int, error) {
	p, err := netip.ParsePrefix(prefix)
	if err != nil || !p.Addr().Is4() {
		return 0, fmt.Errorf("prefix IPv4 không hợp lệ: %q", prefix)
	}
	rules := map[string]struct{ reserved, max int }{"aws": {5, 28}, "azure": {5, 29}, "gcp": {4, 29}}
	r, ok := rules[cloud]
	if !ok || p.Bits() > r.max {
		return 0, errors.New("cloud lạ hoặc subnet quá nhỏ")
	}
	return 1<<(32-p.Bits()) - r.reserved, nil
}

func Next(vpc string, used []string, bits int) (string, error) {
	v, err := netip.ParsePrefix(vpc)
	if err != nil || !v.Addr().Is4() || bits < v.Bits() || bits > 32 {
		return "", errors.New("VPC hoặc prefix không hợp lệ")
	}
	var taken []netip.Prefix
	for _, s := range used {
		p, err := netip.ParsePrefix(s)
		if err != nil {
			return "", err
		}
		taken = append(taken, p)
	}
	base := binary.BigEndian.Uint32(v.Masked().Addr().AsSlice())
	size := uint64(1) << (32 - bits)
next:
	for i := uint64(0); i < uint64(1)<<(bits-v.Bits()); i++ {
		var b [4]byte
		binary.BigEndian.PutUint32(b[:], base+uint32(i*size))
		c := netip.PrefixFrom(netip.AddrFrom4(b), bits)
		for _, p := range taken {
			if c.Overlaps(p) {
				continue next
			}
		}
		return c.String(), nil
	}
	return "", errors.New("VPC hết chỗ")
}
