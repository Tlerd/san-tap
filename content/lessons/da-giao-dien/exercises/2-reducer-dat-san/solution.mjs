export const initialState = { status: 'idle', slot: null, requestId: 0, booking: null, message: null, stale: false };

export function reducer(state, action) {
  const { status } = state;
  const current = status === 'submitting' && action.requestId === state.requestId;
  const canSend = status === 'selected' || status === 'error';
  switch (action.type) {
    case 'select':
      if (status === 'submitting' || status === 'unknown') return state;
      return { ...state, status: 'selected', slot: action.slot, message: null, booking: null, stale: false };
    case 'submit':
      return canSend ? { ...state, status: 'submitting', requestId: state.requestId + 1, message: null } : state;
    case 'done':
      return current ? { ...state, status: 'booked', booking: action.booking } : state;
    case 'failed': {
      if (!current) return state;
      const { kind, status: code, message } = action.error;
      if (kind === 'timeout' || kind === 'network') return { ...state, status: 'unknown' };
      if (code === 409) return { ...state, status: 'idle', slot: null, message, stale: true };
      return { ...state, status: 'error', message };
    }
    case 'slots':
      if (canSend && !action.free.includes(state.slot)) {
        return { ...state, status: 'idle', slot: null, message: 'Giờ bạn chọn vừa hết', stale: false };
      }
      return state.stale ? { ...state, stale: false } : state;
    case 'checked':
      if (status !== 'unknown') return state;
      return action.found
        ? { ...state, status: 'booked', booking: action.found }
        : { ...state, status: 'selected' };
    default:
      return state;
  }
}
