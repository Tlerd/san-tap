package exercise

type Request struct{ Method, Path string }

type Handler func(Request) (string, error)

func Serve(req Request, old, next Handler, same func(a, b string) bool) (body, diff string, err error) {
	body, err = old(req)
	if err != nil || (req.Method != "GET" && req.Method != "HEAD") {
		return body, "skipped", err
	}
	return body, shadow(req, body, next, same), nil
}

func shadow(req Request, want string, next Handler, same func(a, b string) bool) (diff string) {
	defer func() {
		if recover() != nil {
			diff = "shadow-error"
		}
	}()
	got, err := next(req)
	switch {
	case err != nil:
		return "shadow-error"
	case same(want, got):
		return "same"
	}
	return "mismatch"
}
