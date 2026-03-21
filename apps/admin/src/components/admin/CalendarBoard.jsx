import { memo, useMemo } from 'react'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import interactionPlugin from '@fullcalendar/interaction'
import ruLocale from '@fullcalendar/core/locales/ru'

function CalendarBoard({
  events,
  onDateClick,
  onRangeSelect,
  onEventClick,
  onDatesSet,
  selectedDate,
  selectedRange,
  selectionAnchor,
  initialView = 'dayGridMonth',
}) {
  const resolvedView = useMemo(() => initialView, [initialView])

  const toLocalDateKey = (date) => {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }

  const dayCellClassNames = (arg) => {
    const dateStr = toLocalDateKey(arg.date)
    if (selectedDate && dateStr === selectedDate) return ['is-selected']
    if (selectionAnchor && dateStr === selectionAnchor) return ['is-selected']
    if (selectedRange?.from && selectedRange?.to) {
      if (dateStr >= selectedRange.from && dateStr <= selectedRange.to) return ['is-in-range']
    }
    return []
  }

  return (
    <div className="calendar-board">
      <FullCalendar
        plugins={[dayGridPlugin, interactionPlugin]}
        initialView={resolvedView}
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: '',
        }}
        locales={[ruLocale]}
        locale="ru"
        firstDay={1}
        height="auto"
        dayMaxEvents={3}
        progressiveEventRendering
        selectable
        selectMirror
        unselectAuto={false}
        editable={false}
        eventStartEditable={false}
        eventDurationEditable={false}
        events={events}
        dateClick={onDateClick}
        select={onRangeSelect}
        eventClick={onEventClick}
        datesSet={onDatesSet}
        dayCellClassNames={dayCellClassNames}
      />
    </div>
  )
}

export default memo(CalendarBoard)
