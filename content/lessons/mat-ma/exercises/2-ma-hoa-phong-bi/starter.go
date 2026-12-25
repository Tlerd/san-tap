package exercise

type Envelope struct {
	WrappedKey []byte // data key đã mã hóa bằng master key
	Data       []byte // dữ liệu đã mã hóa bằng data key
}

// Seal hiện chưa mã hóa gì.
func Seal(master []byte, recordID string, plain []byte) (Envelope, error) {
	return Envelope{Data: plain}, nil
}

func Open(master []byte, recordID string, env Envelope) ([]byte, error) {
	return env.Data, nil
}

func Rewrap(oldMaster, newMaster []byte, recordID string, env Envelope) (Envelope, error) {
	return env, nil
}
