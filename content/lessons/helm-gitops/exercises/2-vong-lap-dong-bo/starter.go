package exercise

type Object struct {
	Name    string
	Wave    int
	Spec    string
	Owned   bool
	Healthy bool
}

type Options struct {
	NewCommit, SelfHeal, Prune bool
}

type Action struct {
	Verb, Name string // Verb: apply, prune
}

func Sync(git []Object, live map[string]Object, opt Options) (actions []Action, outOfSync bool, err error) {
	// TODO
	return nil, false, nil
}
