import { forwardRef } from 'react'
import type { FC, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: ReactNode
  suffix?: ReactNode
  invalid?: boolean
}

/** 文本输入：外壳负责描边与焦点环，内部是原生 input */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { icon, suffix, invalid = false, className = '', ...rest },
  ref,
) {
  return (
    <div className={`ui-input ${invalid ? 'ui-input--invalid' : ''} ${className}`.trim()}>
      {icon && <span className="ui-input__icon">{icon}</span>}
      <input ref={ref} {...rest} />
      {suffix && <span className="ui-input__suffix">{suffix}</span>}
    </div>
  )
})

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { invalid = false, className = '', ...rest },
  ref,
) {
  return (
    <div className={`ui-input ui-input--area ${invalid ? 'ui-input--invalid' : ''} ${className}`.trim()}>
      <textarea ref={ref} {...rest} />
    </div>
  )
})

export interface FieldProps {
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  htmlFor?: string
  children: ReactNode
}

/** 标签 + 控件 + 提示：替代 antd Form.Item 的视觉部分 */
export const Field: FC<FieldProps> = ({ label, hint, error, htmlFor, children }) => (
  <div className="ui-field">
    {label && (
      <label className="ui-field__label" htmlFor={htmlFor}>
        {label}
      </label>
    )}
    {children}
    {error ? (
      <span className="ui-field__hint ui-field__hint--error">{error}</span>
    ) : hint ? (
      <span className="ui-field__hint">{hint}</span>
    ) : null}
  </div>
)
