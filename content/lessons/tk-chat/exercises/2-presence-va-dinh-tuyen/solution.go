package exercise

import "time"

type link struct {
	gateway string
	expires time.Time
}

type Router struct {
	ttl   time.Duration
	now   func() time.Time
	users map[string]map[string]link
}

func NewRouter(ttl time.Duration, now func() time.Time) *Router {
	return &Router{ttl: ttl, now: now, users: map[string]map[string]link{}}
}

func (r *Router) Heartbeat(user, device, gateway string) {
	if r.users[user] == nil {
		r.users[user] = map[string]link{}
	}
	r.users[user][device] = link{gateway, r.now().Add(r.ttl)}
}

func (r *Router) Disconnect(user, device, gateway string) {
	if r.users[user][device].gateway == gateway {
		delete(r.users[user], device)
	}
}

func (r *Router) gateways(user string) map[string]bool {
	out := map[string]bool{}
	for _, l := range r.users[user] {
		if r.now().Before(l.expires) {
			out[l.gateway] = true
		}
	}
	return out
}

func (r *Router) Online(user string) bool {
	return len(r.gateways(user)) > 0
}

func (r *Router) Route(members []string, sender string) (map[string][]string, []string) {
	byGateway := map[string][]string{}
	var offline []string
	for _, user := range members {
		if user == sender {
			continue
		}
		set := r.gateways(user)
		if len(set) == 0 {
			offline = append(offline, user)
		}
		for g := range set {
			byGateway[g] = append(byGateway[g], user)
		}
	}
	return byGateway, offline
}
