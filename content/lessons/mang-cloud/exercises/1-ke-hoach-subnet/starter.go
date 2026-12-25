package exercise

import "net/netip"

func Usable(prefix, cloud string) (int, error) {
	p, err := netip.ParsePrefix(prefix)
	if err != nil {
		return 0, err
	}
	return 1 << (32 - p.Bits()), nil
}

// Next chỉ so chuỗi, nên bỏ sót khối khác cỡ chồng lên nhau.
func Next(vpc string, used []string, bits int) (string, error) {
	return vpc, nil
}
