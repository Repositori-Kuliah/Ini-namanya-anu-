import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onToggle: () => void;
  label: string;
  activeColorClass?: string;
  title?: string;
  disabled?: boolean;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onToggle,
  label,
  activeColorClass = 'bg-[#3d1018]',
  title,
  disabled = false,
}) => (
  <button
    type="button"
    onClick={onToggle}
    disabled={disabled}
    aria-pressed={checked}
    aria-label={label}
    title={title}
    className={`w-12 h-6 shrink-0 flex items-center rounded-full p-1 transition-colors duration-200 ${
      disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'
    } ${checked ? activeColorClass : 'bg-[#e0dcd8]'}`}
  >
    <div
      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ${
        checked ? 'translate-x-6' : 'translate-x-0'
      }`}
    />
  </button>
);