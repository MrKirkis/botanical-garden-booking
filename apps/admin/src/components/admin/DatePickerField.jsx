import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'

function parseValue(value) {
  if (!value) return null
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function toDateString(date) {
  if (!date) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function DatePickerField({ value, onChange, placeholder = 'Выберите дату' }) {
  return (
    <DatePicker
      selected={parseValue(value)}
      onChange={(date) => onChange(toDateString(date))}
      placeholderText={placeholder}
      dateFormat="dd.MM.yyyy"
      className="input-like"
      popperClassName="admin-datepicker-popper"
      showPopperArrow={false}
    />
  )
}
