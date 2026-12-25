export const initialState = { status: 'idle', slot: null, requestId: 0, booking: null, message: null, stale: false };

export function reducer(state, action) {
  // Bản ngây thơ: tin mọi action.
  switch (action.type) {
    case 'select':
      return { ...state, status: 'selected', slot: action.slot };
    case 'submit':
      return { ...state, status: 'submitting', requestId: state.requestId + 1 };
    case 'done':
      return { ...state, status: 'booked', booking: action.booking };
    case 'failed':
      return { ...state, status: 'error', message: action.error.message };
    default:
      return state;
  }
}
