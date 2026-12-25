package exercise

const alphabet = "0123456789bcdefghjkmnpqrstuvwxyz"

// Encode đang chia vĩ độ trước.
func Encode(lat, lon float64, n int) string {
	latLo, latHi := -90.0, 90.0
	lonLo, lonHi := -180.0, 180.0
	out := make([]byte, 0, n)
	index := 0
	for i := range 5 * n {
		lo, hi, v := &lonLo, &lonHi, lon
		if i%2 == 0 {
			lo, hi, v = &latLo, &latHi, lat
		}
		index <<= 1
		if mid := (*lo + *hi) / 2; v >= mid {
			index |= 1
			*lo = mid
		} else {
			*hi = mid
		}
		if i%5 == 4 {
			out = append(out, alphabet[index])
			index = 0
		}
	}
	return string(out)
}

// Neighborhood đang trả đúng một ô.
func Neighborhood(lat, lon float64, n int) []string {
	return []string{Encode(lat, lon, n)}
}
