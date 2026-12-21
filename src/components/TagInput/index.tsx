import { useState } from 'react'
import type { FC, KeyboardEvent } from 'react'
import Icon from '../../ui/icons'
import './index.css'

interface TagInputProps {
  tags: string[]
  onChange: (tags: string[]) => void
}

/** 标签输入：回车添加、退格删除、可点 ✕ 移除 */
const TagInput: FC<TagInputProps> = ({ tags, onChange }) => {
  const [inputValue, setInputValue] = useState('')

  const commit = () => {
    const value = inputValue.trim().replace(/[,，]/g, '')
    if (value && !tags.includes(value) && tags.length < 20) onChange([...tags, value])
    setInputValue('')
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      commit()
      return
    }
    if (event.key === 'Backspace' && inputValue === '' && tags.length > 0) {
      onChange(tags.slice(0, -1))
    }
  }

  return (
    <div className="tag-input">
      {tags.map(tag => (
        <span key={tag} className="tag-chip">
          {tag}
          <button
            type="button"
            className="tag-chip__remove"
            aria-label={`移除标签 ${tag}`}
            onClick={() => onChange(tags.filter(item => item !== tag))}
          >
            <Icon name="x" size={10} />
          </button>
        </span>
      ))}
      <input
        className="tag-input__field"
        value={inputValue}
        maxLength={20}
        placeholder={tags.length === 0 ? '输入标签后回车' : ''}
        aria-label="添加标签"
        onChange={event => setInputValue(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={commit}
      />
    </div>
  )
}

export default TagInput
