package exercise

type Config struct {
	Capacity float64 // request/giây làm được
	Retries  int     // số lần gửi lại tối đa
	Budget   float64 // retry tối đa theo tỉ lệ tải mới, âm là không giới hạn
}

// Settle trả tải tới server sau khi vòng retry đã lắng, bắt đầu từ start.
func Settle(cfg Config, load, start float64) float64 {
	// Cách ngây thơ: tải mới nhỏ hơn sức chứa thì chắc ổn.
	return load
}

// HiddenCapacity trả mức tải lớn nhất mà sau cú hích hệ thống vẫn tự hồi.
func HiddenCapacity(cfg Config) int {
	return int(cfg.Capacity)
}
