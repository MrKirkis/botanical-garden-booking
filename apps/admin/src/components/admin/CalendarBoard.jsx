import { memo, useEffect, useMemo, useRef } from 'react'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import interactionPlugin from '@fullcalendar/interaction'
import ruLocale from '@fullcalendar/core/locales/ru'
import useMediaQuery from '../../lib/useMediaQuery'

function CalendarBoard({
  events,
  onDateClick,
  onDayAreaClick,
  onRangeSelect,
  onEventClick,
  onDatesSet,
  selectedDate,
  selectedRange,
  selectionAnchor,
  initialView = 'dayGridMonth',
}) {
  const resolvedView = useMemo(() => initialView, [initialView])
  const onDayAreaClickRef = useRef(onDayAreaClick)
  const isSmallScreen = useMediaQuery('(max-width: 640px)')

  useEffect(() => {
    onDayAreaClickRef.current = onDayAreaClick
  }, [onDayAreaClick])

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
        headerToolbar={isSmallScreen
          ? {
              left: 'prev,next',
              center: 'title',
              right: 'today',
            }
          : {
              left: 'prev,next today',
              center: 'title',
              right: '',
            }}
        locales={[ruLocale]}
        locale="ru"
        firstDay={1}
        height="auto"
        dayMaxEvents={isSmallScreen ? 2 : 3}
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
        dayCellDidMount={(arg) => {
          const eventsArea = arg.el.querySelector('.fc-daygrid-day-events')
          if (!eventsArea) return

          eventsArea.style.cursor = 'pointer'
          const handleClick = () => onDayAreaClickRef.current?.(arg.date)
          eventsArea.addEventListener('click', handleClick)
          arg.el._dayEventsClickCleanup = () => {
            eventsArea.removeEventListener('click', handleClick)
          }
        }}
        dayCellWillUnmount={(arg) => {
          arg.el._dayEventsClickCleanup?.()
        }}
      />
    </div>
  )
}

export default memo(CalendarBoard)
