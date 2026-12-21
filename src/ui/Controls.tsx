import type { FC, ReactNode } from 'react'

export interface SwitchProps {
  checked: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
  label?: string
}

/** 开关：role="switch" + aria-checked 驱动样式 */
export const Switch: FC<SwitchProps> = ({ checked, onChange, disabled = false, label }) => (
  <button
    type="button"
    role="switch"
    className="ui-switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange?.(!checked)}
  />
)

export interface SliderProps {
  value: number
  onChange?: (value: number) => void
  min?: number
  max?: number
  step?: number
  label?: string
}

/** 滑杆：原生 range，进度条由 --pct 着色 */
export const Slider: FC<SliderProps> = ({ value, onChange, min = 0, max = 100, step = 1, label }) => {
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100
  return (
    <input
      className="ui-range"
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-label={label}
      style={{ ['--pct' as string]: `${pct}%` }}
      onChange={event => onChange?.(Number(event.target.value))}
    />
  )
}

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
}

export interface SegmentedProps<T extends string> {
  value: T
  options: SegmentedOption<T>[]
  onChange?: (value: T) => void
  block?: boolean
  ariaLabel?: string
}

/** 分段控件：用于主题、密度、导入方式等 2–4 档互斥选择 */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  block = false,
  ariaLabel,
}: SegmentedProps<T>) {
  return (
    <div className={`ui-seg ${block ? 'ui-seg--block' : ''}`.trim()} role="radiogroup" aria-label={ariaLabel}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          role="radio"
          className="ui-seg__item"
          aria-checked={option.value === value}
          onClick={() => onChange?.(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export interface RadioCardProps {
  checked: boolean
  title: ReactNode
  description?: ReactNode
  tone?: 'default' | 'danger'
  onSelect?: () => void
  disabled?: boolean
}

/** 卡片式单选：解释成本高的选项（导入方式、覆盖范围）用它 */
export const RadioCard: FC<RadioCardProps> = ({
  checked,
  title,
  description,
  tone = 'default',
  onSelect,
  disabled = false,
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={checked}
    className="ui-radio-card"
    data-checked={checked}
    data-tone={tone}
    disabled={disabled}
    onClick={onSelect}
  >
    <span className="ui-radio-card__mark" aria-hidden="true" />
    <span>
      <span className="ui-radio-card__title">{title}</span>
      {description && <span className="ui-radio-card__desc">{description}</span>}
    </span>
  </button>
)
