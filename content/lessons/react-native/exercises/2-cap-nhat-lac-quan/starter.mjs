// Sửa cả hai hàm. Cách dưới đây chụp số cũ rồi gán đè lại.
export function reducer(state, action) {
  switch (action.type) {
    case 'join':
      return { ...state, before: state.serverCount, serverCount: state.serverCount + 1, joined: true, pendingId: action.requestId };
    case 'rejected':
      return { ...state, serverCount: state.before, joined: false, pendingId: null, error: action.message };
    case 'update':
      return { ...state, serverCount: action.count };
    default:
      return state;
  }
}

export function view(state) {
  return { count: state.serverCount, joined: state.joined, busy: false };
}
