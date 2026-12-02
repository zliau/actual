import { Input } from '@actual-app/components/input';
import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';

// A price or cost in the comparison, outlined while it still needs filling in
export function ReconcileNumberInput({
  label,
  value,
  isMissing,
  disabled,
  height,
  onChange,
}: {
  label: string;
  value: string;
  isMissing: boolean;
  disabled: boolean;
  // Taller on narrow screens, for touch
  height?: number;
  onChange: (value: string) => void;
}) {
  return (
    <Input
      aria-label={label}
      inputMode="decimal"
      value={value}
      disabled={disabled}
      onChangeValue={onChange}
      style={{
        width: '100%',
        ...(height != null && { height }),
        textAlign: 'right',
        ...styles.tnum,
        ...(isMissing && { borderColor: theme.errorBorder }),
      }}
    />
  );
}
