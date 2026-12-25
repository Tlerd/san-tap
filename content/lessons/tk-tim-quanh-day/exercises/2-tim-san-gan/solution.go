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

func Haversine(a, b Point) float64 {
	rad := func(x float64) float64 { return x * math.Pi / 180 }
	sinLat := math.Sin(rad(b.Lat-a.Lat) / 2)
	sinLon := math.Sin(rad(b.Lon-a.Lon) / 2)
	h := sinLat*sinLat + math.Cos(rad(a.Lat))*math.Cos(rad(b.Lat))*sinLon*sinLon
	return 2 * 6_371_000 * math.Asin(math.Sqrt(h))
}

func Nearby(candidates []Venue, q Point, radius float64, limit int, free func(int) bool) []Result {
	var near []Result
	for _, v := range candidates {
		if d := Haversine(q, v.At); d <= radius {
			near = append(near, Result{v.ID, d})
		}
	}
	slices.SortFunc(near, func(a, b Result) int {
		return cmp.Or(cmp.Compare(a.Meters, b.Meters), cmp.Compare(a.ID, b.ID))
	})
	var out []Result
	for _, r := range near {
		if len(out) == limit {
			break
		}
		if free(r.ID) {
			out = append(out, r)
		}
	}
	return out
}
