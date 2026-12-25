package exercise

import "math"

const alphabet = "0123456789bcdefghjkmnpqrstuvwxyz"

func Encode(lat, lon float64, n int) string {
	latLo, latHi := -90.0, 90.0
	lonLo, lonHi := -180.0, 180.0
	out := make([]byte, 0, n)
	index := 0
	for i := range 5 * n {
		lo, hi, v := &latLo, &latHi, lat
		if i%2 == 0 {
			lo, hi, v = &lonLo, &lonHi, lon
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

func Neighborhood(lat, lon float64, n int) []string {
	width := 360 / math.Pow(2, float64((5*n+1)/2))
	height := 180 / math.Pow(2, float64(5*n/2))
	seen := map[string]bool{}
	var out []string
	for dy := -1; dy <= 1; dy++ {
		y := lat + float64(dy)*height
		if y > 90 || y < -90 {
			continue
		}
		for dx := -1; dx <= 1; dx++ {
			x := lon + float64(dx)*width
			if x >= 180 {
				x -= 360
			} else if x < -180 {
				x += 360
			}
			if code := Encode(y, x, n); !seen[code] {
				seen[code] = true
				out = append(out, code)
			}
		}
	}
	return out
}
