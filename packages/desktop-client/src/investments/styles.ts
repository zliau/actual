import type { CSSProperties } from 'react';

// Read by screen readers but not shown, as for a label that names a Select,
// which doesn't take an aria-label
export const visuallyHiddenStyle: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};
