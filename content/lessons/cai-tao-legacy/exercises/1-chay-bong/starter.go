package exercise

type Request struct{ Method, Path string }

type Handler func(Request) (string, error)

func Serve(req Request, old, next Handler, same func(a, b string) bool) (body, diff string, err error) {
	got, err := next(req)
	if err != nil {
		return "", "shadow-error", err
	}
	body, err = old(req)
	if same(body, got) {
		return got, "same", err
	}
	return got, "mismatch", err
}
