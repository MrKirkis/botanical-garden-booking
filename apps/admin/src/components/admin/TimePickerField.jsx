import { useEffect, useState } from 'react'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import useMediaQuery from '../../lib/useMediaQuery'
import { ADMIN_DATEPICKER_LOCALE } from '../../lib/datepickerLocale'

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

function formatTimeDraft(value) {
  const digits = String(value ?? '').replace(/\D/g, '').slice(0, 4)
  if (digits.length <= 2) return digits
  return `${digits.slice(0, 2)}:${digits.slice(2)}`
}

function parseManualTime(value) {
  const match = String(value ?? '').match(/^(\d{2}):(\d{2})$/)
  if (!match) return null

  const [, hours, minutes] = match
  const hh = Number(hours)
  const mm = Number(minutes)
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null

  return `${hours}:${minutes}`
}

export default function TimePickerField({ value, onChange }) {
  const [draftValue, setDraftValue] = useState(String(value || ''))
  const isSmallScreen = useMediaQuery('(max-width: 640px)')

  useEffect(() => {
    setDraftValue(String(value || ''))
  }, [value])

  return (
    <DatePicker
      selected={parseTime(value)}
      locale={ADMIN_DATEPICKER_LOCALE}
      value={draftValue}
      onChange={(date) => {
        const nextValue = toTimeString(date)
        setDraftValue(nextValue)
        onChange(nextValue)
      }}
      onChangeRaw={(event) => {
        const nextDraft = formatTimeDraft(event.target.value)
        setDraftValue(nextDraft)

        if (!nextDraft) {
          onChange('')
          return
        }

        const parsed = parseManualTime(nextDraft)
        if (parsed) onChange(parsed)
      }}
      showTimeSelect
      showTimeSelectOnly
      timeIntervals={15}
      timeCaption="Время"
      dateFormat="HH:mm"
      className="input-like"
      calendarClassName="admin-datepicker-calendar admin-datepicker-calendar--time"
      popperPlacement="bottom-start"
      popperClassName="admin-datepicker-popper"
      showPopperArrow={false}
      withPortal={isSmallScreen}
    />
  )
}
