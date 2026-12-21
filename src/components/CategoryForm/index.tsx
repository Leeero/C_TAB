import { useId, useState } from 'react'
import type { FC } from 'react'
import { Input } from '../../ui'
import { ACCENT_PRESETS } from '../../utils/theme'
import IconSelect from '../IconSelect'
import './index.css'

export interface CategoryFormValues {
  name: string
  icon: string
  color?: string
}

interface CategoryFormProps {
  initialValues?: Partial<CategoryFormValues>
  onSubmit: (values: CategoryFormValues) => void
  /** 由外层 Dialog 的提交按钮通过 form 属性关联 */
  formId?: string
  autoFocus?: boolean
}

const MAX_NAME = 10

/**
 * 分类表单：受控实现（不再依赖 antd Form）。
 * 校验只有两条：名称必填、≤10 字；图标必选。
 */
const CategoryForm: FC<CategoryFormProps> = ({ initialValues, onSubmit, formId, autoFocus = false }) => {
  const nameId = useId()
  const [name, setName] = useState(initialValues?.name ?? '')
  const [icon, setIcon] = useState(initialValues?.icon ?? 'AppstoreOutlined')
  const [color, setColor] = useState<string | undefined>(initialValues?.color)
  const [touched, setTouched] = useState(false)

  const trimmed = name.trim()
  const nameError = touched && trimmed.length === 0 ? '请输入分类名称' : undefined

  return (
    <form
      id={formId}
      className="category-form"
      noValidate
      onSubmit={event => {
        event.preventDefault()
        setTouched(true)
        if (trimmed.length === 0) return
        onSubmit({ name: trimmed, icon, color })
      }}
    >
      <div className="ui-field">
        <label className="ui-field__label" htmlFor={nameId}>
          分类名称
        </label>
        <Input
          id={nameId}
          value={name}
          maxLength={MAX_NAME}
          autoFocus={autoFocus}
          invalid={Boolean(nameError)}
          placeholder="例如：开发、设计、阅读"
          onChange={event => setName(event.target.value)}
          onBlur={() => setTouched(true)}
          suffix={`${name.length}/${MAX_NAME}`}
        />
        {nameError ? (
          <span className="ui-field__hint ui-field__hint--error">{nameError}</span>
        ) : (
          <span className="ui-field__hint">用于分类轨道与分区标题。</span>
        )}
      </div>

      <div className="ui-field">
        <span className="ui-field__label">分类图标</span>
        <IconSelect value={icon} onChange={setIcon} />
      </div>

      <div className="ui-field">
        <span className="ui-field__label">图标颜色</span>
        <div className="category-color-row">
          <button
            type="button"
            className={`category-color-dot category-color-dot--none ${color ? '' : 'is-active'}`.trim()}
            onClick={() => setColor(undefined)}
            aria-label="不设置颜色"
            title="跟随强调色"
          />
          {ACCENT_PRESETS.map(preset => (
            <button
              key={preset.id}
              type="button"
              className={`category-color-dot ${color === preset.hex ? 'is-active' : ''}`.trim()}
              style={{ background: preset.hex }}
              onClick={() => setColor(preset.hex)}
              aria-label={preset.name}
              title={preset.name}
            />
          ))}
        </div>
      </div>
    </form>
  )
}

export default CategoryForm
