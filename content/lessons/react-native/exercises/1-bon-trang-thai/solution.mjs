export const initialState = { status: 'loading', requestId: null, slots: [], error: null };

export function reducer(state, action) {
  switch (action.type) {
    case 'load':
      return { status: 'loading', requestId: action.requestId, slots: [], error: null };
    case 'success':
      if (action.requestId !== state.requestId) return state;
      return { ...state, status: action.slots.length ? 'ready' : 'empty', slots: action.slots };
    case 'failure':
      if (action.requestId !== state.requestId) return state;
      return { ...state, status: 'error', error: action.message };
    default:
      return state;
  }
}
