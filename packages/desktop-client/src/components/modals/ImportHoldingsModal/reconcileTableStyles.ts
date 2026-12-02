import type { CSSProperties } from 'react';

import { styles } from '@actual-app/components/styles';

const COLUMN_WIDTHS = [
  '24px',
  '1fr',
  '90px',
  '90px',
  '1.6fr',
  '110px',
  '110px',
];

export const reconcileGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: COLUMN_WIDTHS.join(' '),
  gap: 10,
  alignItems: 'center',
  padding: '6px 10px',
};

export const reconcileNumberStyle: CSSProperties = {
  textAlign: 'right',
  ...styles.tnum,
};
