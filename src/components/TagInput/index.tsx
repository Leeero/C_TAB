import { useState } from 'react'
import type { FC } from 'react'
import { Input, Tag } from 'antd'
import './index.css'

interface TagInputProps {
  tags: string[]
  onChange: (tags: string[]) => void
}

const TagInput: FC<TagInputProps> = ({ tags, onChange }) => {
  const [inputValue, setInputValue] = useState('')

  const commit = () => {
    const value = inputValue.trim().replace(/,/g, '')
    if (value && !tags.includes(value) && tags.length < 20) onChange([...tags, value])
    setInputValue('')
  }

  return (
    <div className="tag-input-wrapper">
      {tags.map(tag => (
        <Tag key={tag} closable onClose={() => onChange(tags.filter(item => item !== tag))} color="blue">
          {tag}
        </Tag>
      ))}
      <Input
        size="small"
        className="tag-input-field"
        value={inputValue}
        onChange={event => setInputValue(event.target.value)}
        onBlur={commit}
        onPressEnter={event => {
          event.preventDefault()
          commit()
        }}
        placeholder="输入标签后回车"
        maxLength={20}
        aria-label="添加标签"
      />
    </div>
  )
}

export default TagInput
