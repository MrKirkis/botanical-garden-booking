import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'

function parseTime(value) {
  const [hours, minutes] = String(value || '10:00').split(':').map(Number)
  const date = new Date()
  date.setHours(Number.isFinite(hours) ? hours : 10, Number.isFinite(minutes) ? minutes : 0, 0, 0)
  return date
}

function toTimeString(date) {
  if (!date) return ''
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

export default function TimePickerField({ value, onChange }) {
  return (
    <DatePicker
      selected={parseTime(value)}
      onChange={(date) => onChange(toTimeString(date))}
      showTimeSelect
      showTimeSelectOnly
      timeIntervals={15}
      timeCaption="Время"
      dateFormat="HH:mm"
      className="input-like"
      popperClassName="admin-datepicker-popper"
      showPopperArrow={false}
    />
  )
}
