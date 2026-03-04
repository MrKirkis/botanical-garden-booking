import { memo, useMemo } from 'react'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'
import ruLocale from '@fullcalendar/core/locales/ru'

function CalendarBoard({
  events,
  onDateClick,
  onRangeSelect,
  onEventClick,
  onDatesSet,
  initialView = 'dayGridMonth',
}) {
  const resolvedView = useMemo(() => {
    if (typeof window === 'undefined') return initialView
    if (window.innerWidth <= 768) return 'timeGridWeek'
    return initialView
  }, [initialView])

  return (
    <div className="calendar-board">
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView={resolvedView}
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: 'dayGridMonth,timeGridWeek,timeGridDay',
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
      />
    </div>
  )
}

export default memo(CalendarBoard)
