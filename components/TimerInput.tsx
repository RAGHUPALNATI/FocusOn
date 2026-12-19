interface TimerInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  unit?: string;
  placeholder?: string;
  error?: string | null;
  disabled?: boolean;
}

export function TimerInput({
  id,
  label,
  value,
  onChange,
  unit = 'min',
  placeholder = '1',
  error = null,
  disabled = false,
}: TimerInputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-[11px] font-medium tracking-wide text-fg-muted uppercase"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min="0.1"
          step="any"
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={`h-9 w-full rounded-lg border bg-fg-white pr-11 pl-3 text-sm font-medium text-fg-text tabular-nums transition-all outline-none placeholder:text-fg-muted/60 disabled:cursor-not-allowed disabled:bg-fg-soft disabled:text-fg-muted ${
            error
              ? 'border-fg-danger focus:border-fg-danger focus:ring-2 focus:ring-fg-danger/15'
              : 'border-fg-border focus:border-fg-violet focus:ring-2 focus:ring-fg-violet/15'
          }`}
        />
        <span className="pointer-events-none absolute right-3 text-xs font-medium text-fg-muted">
          {unit}
        </span>
      </div>
      {error && <p className="text-[11px] leading-tight text-fg-danger">{error}</p>}
    </div>
  );
}
