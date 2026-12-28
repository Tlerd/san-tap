package exercise

const bucketMs = 10 * 24 * 60 * 60 * 1000

type Fetch func(channelID, bucket, before int64, limit int) []int64

func Bucket(id int64) int64 {
	return id / bucketMs
}

func Recent(channelID, before int64, limit int, fetch Fetch) []int64 {
	// Mới chỉ đọc bucket hiện tại, kênh vắng sẽ thấy gần như trống.
	return fetch(channelID, Bucket(before), before, limit)
}
