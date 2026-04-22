import { useEffect, useState } from 'react'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import useMediaQuery from '../../lib/useMediaQuery'
import { ADMIN_DATEPICKER_LOCALE } from '../../lib/datepickerLocale'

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

function toDisplayDate(value) {
  if (!value) return ''
  const [year, month, day] = String(value).split('-')
  if (!year || !month || !day) return ''
  return `${day}.${month}.${year}`
}

function parseManualDate(value) {
  const match = String(value ?? '').match(/^(\d{2})\.(\d{2})\.(\d{4})$/)
  if (!match) return null

  const [, day, month, year] = match
  const iso = `${year}-${month}-${day}`
  const parsed = parseValue(iso)
  if (!parsed) return null

  const isSameDate =
    parsed.getFullYear() === Number(year) &&
    parsed.getMonth() + 1 === Number(month) &&
    parsed.getDate() === Number(day)

  return isSameDate ? iso : null
}

function formatDateDraft(value) {
  const digits = String(value ?? '').replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}.${digits.slice(2)}`
  return `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4)}`
}

export default function DatePickerField({ value, onChange, placeholder = 'Выберите дату' }) {
  const [draftValue, setDraftValue] = useState(toDisplayDate(value))
  const isSmallScreen = useMediaQuery('(max-width: 640px)')

  useEffect(() => {
    setDraftValue(toDisplayDate(value))
  }, [value])

  return (
    <DatePicker
      selected={parseValue(value)}
      locale={ADMIN_DATEPICKER_LOCALE}
      value={draftValue}
      onChange={(date) => {
        const nextValue = toDateString(date)
        setDraftValue(toDisplayDate(nextValue))
        onChange(nextValue)
      }}
      onChangeRaw={(event) => {
        const nextDraft = formatDateDraft(event.target.value)
        setDraftValue(nextDraft)

        if (!nextDraft) {
          onChange('')
          return
        }

        const parsed = parseManualDate(nextDraft)
        if (parsed) onChange(parsed)
      }}
      placeholderText={placeholder}
      dateFormat="dd.MM.yyyy"
      className="input-like"
      calendarClassName="admin-datepicker-calendar"
      popperPlacement="bottom-start"
      popperClassName="admin-datepicker-popper"
      showPopperArrow={false}
      withPortal={isSmallScreen}
    />
  )
}
