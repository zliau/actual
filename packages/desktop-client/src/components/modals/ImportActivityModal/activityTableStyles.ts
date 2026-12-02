import type { CSSProperties } from 'react';

import { styles } from '@actual-app/components/styles';

const COLUMN_WIDTHS = [
  '24px',
  '90px',
  '1fr',
  '70px',
  '110px',
  '1.6fr',
  '90px',
  '90px',
];

export const activityGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: COLUMN_WIDTHS.join(' '),
  gap: 10,
  alignItems: 'center',
  padding: '6px 10px',
};

export const activityNumberStyle: CSSProperties = {
  textAlign: 'right',
  ...styles.tnum,
};
