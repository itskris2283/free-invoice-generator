import { useEffect, useState } from 'preact/hooks';
import type { CurrencyCode } from '../core/invoice';
import { formatMoneyEditable, parseMoneyInput } from '../core/money';

interface MoneyInputProps {
  id: string;
  valueMinor: number;
  currency: CurrencyCode;
  onChangeMinor: (minor: number) => void;
  ariaLabel?: string;
  placeholder?: string;
}

export function MoneyInput({
  id,
  valueMinor,
  currency,
  onChangeMinor,
  ariaLabel,
  placeholder = '0.00',
}: MoneyInputProps) {
  const [text, setText] = useState(() =>
    valueMinor === 0 ? '' : formatMoneyEditable(valueMinor, currency)
  );
  const [focused, setFocused] = useState(false);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(valueMinor === 0 ? '' : formatMoneyEditable(valueMinor, currency));
      setInvalid(false);
    }
  }, [valueMinor, currency, focused]);

  function handleInput(e: Event) {
    const raw = (e.currentTarget as HTMLInputElement).value;
    setText(raw);
    const parsed = parseMoneyInput(raw, currency);
    if (parsed === null) {
      setInvalid(true);
    } else {
      setInvalid(false);
      onChangeMinor(parsed);
    }
  }

  function handleBlur() {
    setFocused(false);
    setInvalid(false);
    setText(valueMinor === 0 ? '' : formatMoneyEditable(valueMinor, currency));
  }

  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      value={text}
      placeholder={placeholder}
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      class={invalid ? 'input-invalid' : undefined}
      onFocus={() => setFocused(true)}
      onInput={handleInput}
      onBlur={handleBlur}
    />
  );
}
