import type { FC } from 'react'
import Icon from './icons'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps {
  value?: string
  onChange?: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  id?: string
  className?: string
  disabled?: boolean
  ariaLabel?: string
}

/**
 * 下拉选择：原生 <select> + 自定义外观。
 * 用原生元素是为了拿到系统级键盘导航与无障碍语义，省掉一份自研 listbox。
 */
const Select: FC<SelectProps> = ({
  value,
  onChange,
  options,
  placeholder,
  id,
  className = '',
  disabled = false,
  ariaLabel,
}) => (
  <div className={`ui-select ${className}`.trim()}>
    <select
      id={id}
      value={value ?? ''}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={event => onChange?.(event.target.value)}
    >
      {placeholder !== undefined && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {options.map(option => (
        <option key={option.value} value={option.value} disabled={option.disabled}>
          {option.label}
        </option>
      ))}
    </select>
    <span className="ui-select__chevron">
      <Icon name="chevron-down" size={14} />
    </span>
  </div>
)

export default Select
