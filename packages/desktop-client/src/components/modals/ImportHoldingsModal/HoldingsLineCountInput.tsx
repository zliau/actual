import { Input } from '@actual-app/components/input';

// How many lines of the file to skip
export function HoldingsLineCountInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <Input
      id={id}
      aria-label={label}
      type="number"
      min="0"
      step="1"
      value={value}
      onChangeValue={text => onChange(Math.abs(parseInt(text, 10) || 0))}
      style={{ width: 60 }}
    />
  );
}
