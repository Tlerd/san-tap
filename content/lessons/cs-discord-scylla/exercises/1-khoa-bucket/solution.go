package exercise

const bucketMs = 10 * 24 * 60 * 60 * 1000

type Fetch func(channelID, bucket, before int64, limit int) []int64

func Bucket(id int64) int64 {
	return (id >> 22) / bucketMs
}

func Recent(channelID, before int64, limit int, fetch Fetch) []int64 {
	var out []int64
	for b := Bucket(before); b >= Bucket(channelID) && len(out) < limit; b-- {
		out = append(out, fetch(channelID, b, before, limit-len(out))...)
	}
	return out
}
