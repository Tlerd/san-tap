package exercise

type Workload struct {
	PerMinute     []int // số request của từng phút trong một ngày
	MeanMs        float64
	PerInstance   int
	TargetUtil    float64
	Spare         int
	RowsPerDay    int
	BytesPerRow   int
	Overhead      float64
	ResponseBytes int
}

type Estimate struct {
	PeakRPS         float64
	InFlight        float64
	Instances       int
	StorageYear     float64
	PeakBytesPerSec float64
	EgressMonth     float64
}

func Plan(w Workload) Estimate {
	// TODO: tính từng trường của Estimate.
	return Estimate{}
}
