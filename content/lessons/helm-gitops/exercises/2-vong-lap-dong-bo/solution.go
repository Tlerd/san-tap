package exercise

import (
	"errors"
	"slices"
	"strings"
)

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
	if len(git) == 0 && opt.Prune {
		return nil, true, errors.New("git rỗng: từ chối prune toàn bộ")
	}
	wanted := map[string]bool{}
	var diff []Object
	minWave, blocked := 0, false
	for _, o := range git {
		wanted[o.Name] = true
		now, ok := live[o.Name]
		differs := !ok || now.Spec != o.Spec
		if differs {
			diff = append(diff, o)
		}
		if (differs || !now.Healthy) && (!blocked || o.Wave < minWave) {
			minWave, blocked = o.Wave, true
		}
	}
	var orphans []Object
	for name, o := range live {
		if o.Owned && !wanted[name] {
			o.Name = name
			orphans = append(orphans, o)
		}
	}
	outOfSync = len(diff)+len(orphans) > 0
	if !opt.NewCommit && !opt.SelfHeal {
		return nil, outOfSync, nil
	}
	if blocked {
		for _, o := range diff {
			if o.Wave == minWave {
				actions = append(actions, Action{"apply", o.Name})
			}
		}
	} else if opt.Prune && len(orphans) > 0 {
		top := slices.MaxFunc(orphans, func(a, b Object) int { return a.Wave - b.Wave }).Wave
		for _, o := range orphans {
			if o.Wave == top {
				actions = append(actions, Action{"prune", o.Name})
			}
		}
	}
	slices.SortFunc(actions, func(a, b Action) int { return strings.Compare(a.Name, b.Name) })
	return actions, outOfSync, nil
}
