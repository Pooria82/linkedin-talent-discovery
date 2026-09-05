import React from 'react';
import { Check } from 'lucide-react';

interface CustomCheckboxProps {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
}

export const CustomCheckbox: React.FC<CustomCheckboxProps> = ({
  checked,
  onChange,
  disabled = false,
  id,
  ariaLabel,
}) => {
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange();
      }}
      className={`custom-checkbox ${checked ? 'is-checked' : ''} ${disabled ? 'is-disabled' : ''}`}
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (!disabled) onChange();
        }
      }}
    >
      <input
        type="checkbox"
        id={id}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="sr-only"
        tabIndex={-1}
      />
      <div className="custom-checkbox-box">
        <Check
          size={12}
          strokeWidth={3}
          className={`custom-checkbox-icon ${checked ? 'is-checked' : ''}`}
        />
      </div>
    </div>
  );
};
