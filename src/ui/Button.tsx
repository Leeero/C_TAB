import type { ButtonHTMLAttributes, FC } from 'react'

type Variant = 'default' | 'primary' | 'ghost' | 'danger' | 'danger-solid'
type Size = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  /** 只放图标：正方形按钮 */
  iconOnly?: boolean
  block?: boolean
  /** 加载中：禁用并显示转圈 */
  loading?: boolean
}

/**
 * 自研按钮：5 个变体 + 3 个尺寸。
 * 默认 variant 是描边按钮，破坏性操作用 danger（描边）或 danger-solid（实心）。
 */
export const Button: FC<ButtonProps> = ({
  variant = 'default',
  size = 'md',
  iconOnly = false,
  block = false,
  loading = false,
  className = '',
  type = 'button',
  disabled,
  children,
  ...rest
}) => {
  const classes = [
    'ui-btn',
    variant !== 'default' ? `ui-btn--${variant}` : '',
    size !== 'md' ? `ui-btn--${size}` : '',
    iconOnly ? 'ui-btn--icon' : '',
    block ? 'ui-btn--block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading && <span className="ui-btn__spinner" aria-hidden="true" />}
      {children}
    </button>
  )
}
