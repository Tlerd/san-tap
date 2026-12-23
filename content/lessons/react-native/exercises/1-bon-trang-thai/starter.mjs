export const initialState = { status: 'loading', requestId: null, slots: [], error: null };

// Sửa hàm này.
export function reducer(state, action) {
  switch (action.type) {
    case 'success':
      return { ...state, slots: action.slots };
    case 'failure':
      return { ...state, slots: [] };
    default:
      return state;
  }
}
