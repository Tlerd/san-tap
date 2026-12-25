package exercise

import "time"

type Router struct {
	users map[string]string
}

// Bản ngây thơ: mỗi người một gateway, không có hạn.
func NewRouter(ttl time.Duration, now func() time.Time) *Router {
	return &Router{users: map[string]string{}}
}

func (r *Router) Heartbeat(user, device, gateway string) {
	r.users[user] = gateway
}

func (r *Router) Disconnect(user, device, gateway string) {
	delete(r.users, user)
}

func (r *Router) Online(user string) bool {
	_, ok := r.users[user]
	return ok
}

func (r *Router) Route(members []string, sender string) (map[string][]string, []string) {
	byGateway := map[string][]string{}
	for _, user := range members {
		byGateway[r.users[user]] = append(byGateway[r.users[user]], user)
	}
	return byGateway, nil
}
