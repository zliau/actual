import type { ReactNode } from 'react';

import { View } from '@actual-app/components/view';

// A labelled option of the holdings import. The label names the control with
// the id, as Select doesn't take an aria-label.
export function HoldingsOptionRow({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 5,
        alignItems: 'center',
      }}
    >
      <label htmlFor={htmlFor}>{label}</label>
      {children}
    </View>
  );
}
