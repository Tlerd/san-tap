package exercise

import (
	"cmp"
	"math"
	"slices"
)

type Point struct{ Lat, Lon float64 }

type Venue struct {
	ID int
	At Point
}

type Result struct {
	ID     int
	Meters float64
}

// Haversine đang coi một độ kinh dài bằng một độ vĩ.
func Haversine(a, b Point) float64 {
	return math.Hypot(a.Lat-b.Lat, a.Lon-b.Lon) * 111_000
}

// Nearby đang cắt limit trước khi lọc giờ trống.
func Nearby(candidates []Venue, q Point, radius float64, limit int, free func(int) bool) []Result {
	var near []Result
	for _, v := range candidates {
		if d := Haversine(q, v.At); d <= radius {
			near = append(near, Result{v.ID, d})
		}
	}
	slices.SortFunc(near, func(a, b Result) int { return cmp.Compare(a.Meters, b.Meters) })
	var out []Result
	for _, r := range near[:min(limit, len(near))] {
		if free(r.ID) {
			out = append(out, r)
		}
	}
	return out
}
