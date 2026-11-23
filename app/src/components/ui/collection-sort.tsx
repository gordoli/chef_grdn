import { SlidersHorizontal } from 'lucide-react';

export function CollectionSort<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <label className="sort-control">
      <SlidersHorizontal size={16} aria-hidden="true" />
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => {
          const option = options.find(([key]) => key === event.target.value);
          if (option) onChange(option[0]);
        }}
      >
        {options.map(([key, title]) => (
          <option key={key} value={key}>
            {title}
          </option>
        ))}
      </select>
    </label>
  );
}
