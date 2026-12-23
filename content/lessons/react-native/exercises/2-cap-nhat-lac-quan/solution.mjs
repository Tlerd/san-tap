export function reducer(state, action) {
  switch (action.type) {
    case 'join':
      if (state.joined || state.pendingId !== null || state.serverCount >= state.capacity) return state;
      return { ...state, pendingId: action.requestId, error: null };
    case 'accepted':
      if (action.requestId !== state.pendingId) return state;
      return { ...state, serverCount: action.count, joined: true, pendingId: null };
    case 'rejected':
      if (action.requestId !== state.pendingId) return state;
      return { ...state, pendingId: null, error: action.message };
    case 'update':
      return { ...state, serverCount: action.count };
    default:
      return state;
  }
}

export function view(state) {
  const busy = state.pendingId !== null;
  return {
    count: Math.min(state.capacity, state.serverCount + (busy ? 1 : 0)),
    joined: state.joined || busy,
    busy,
  };
}
