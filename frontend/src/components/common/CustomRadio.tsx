import React from 'react';

interface CustomRadioProps {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
}

export const CustomRadio: React.FC<CustomRadioProps> = ({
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
      className={`custom-radio ${checked ? 'is-checked' : ''} ${disabled ? 'is-disabled' : ''}`}
      role="radio"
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
        type="radio"
        id={id}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="sr-only"
        tabIndex={-1}
      />
      <div className="custom-radio-circle">
        <div className={`custom-radio-dot ${checked ? 'is-checked' : ''}`} />
      </div>
    </div>
  );
};
