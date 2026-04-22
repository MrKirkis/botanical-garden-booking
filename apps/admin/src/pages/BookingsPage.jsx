import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { authFetch, clearToken } from '../lib/auth'
import KpiCards from '../components/admin/KpiCards'
import CardSection from '../components/admin/CardSection'
import InlineAlert from '../components/admin/InlineAlert'
import ConfirmDialog from '../components/admin/ConfirmDialog'
import DatePickerField from '../components/admin/DatePickerField'
import PageHeader from '../components/admin/PageHeader'
import AdminShell from '../components/admin/AdminShell'
import RowActionsMenu from '../components/admin/RowActionsMenu'
import StickyBulkBar from '../components/admin/StickyBulkBar'

const STATUS_LIST = ['', 'PENDING', 'CONFIRMED', 'CANCELED']
const STATUS_LABEL = {
  PENDING: 'Ожидает',
  CONFIRMED: 'Подтверждена',
  CANCELED: 'Отменена',
}
const SCOPE_LABEL = {
  ACTIVE: 'Активные',
  ARCHIVE: 'Архив',
}

const EMPTY_EDITOR = {
  id: '',
  fullName: '',
  phone: '',
  scheduleId: '',
  allowTourTypeChange: false,
}

function formatDateTime(value) {
  return new Date(value).toLocaleString('ru-RU')
}

function formatSchedule(value, startTime) {
  if (!value || !startTime) return 'Удаленная экскурсия'
  const day = new Date(value).toLocaleDateString('ru-RU')
  return `${day} ${startTime}`
}

function toDateFieldValue(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function BookingsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [status, setStatus] = useState('')
  const [date, setDate] = useState('')
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState('ACTIVE')
  const [selectedIds, setSelectedIds] = useState([])
  const [editor, setEditor] = useState(EMPTY_EDITOR)
  const [editing, setEditing] = useState(false)
  const [candidateSlots, setCandidateSlots] = useState([])
  const [editorCandidateDate, setEditorCandidateDate] = useState('')
  const [loadingCandidates, setLoadingCandidates] = useState(false)
  const [confirmState, setConfirmState] = useState({ open: false, title: '', message: '', helper: '', onConfirm: null, danger: false, confirmLabel: 'Подтвердить' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!location.state?.filters) return
    const next = location.state.filters
    if (next.scope) setScope(next.scope)
    if (next.status) setStatus(next.status)
    if (next.search !== undefined) setSearch(next.search)
    if (next.date !== undefined) setDate(next.date)
    navigate(location.pathname, { replace: true, state: null })
  }, [location.pathname, location.state, navigate])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const params = new URLSearchParams()
      params.set('scope', scope)
      if (status) params.set('status', status)
      if (date) params.set('date', date)
      const query = params.toString()

      const data = await authFetch(`/api/admin/bookings${query ? `?${query}` : ''}`)
      setItems(data.items || [])
      setSelectedIds([])
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearToken()
        navigate('/login')
        return
      }
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [scope, status, date, navigate])

  useEffect(() => {
    authFetch('/api/admin/me')
      .then(load)
      .catch(() => {
        clearToken()
        navigate('/login')
      })
  }, [load, navigate])

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return items
    return items.filter((item) => {
      const fields = [item.fullName, item.phone, item.id, item.schedule?.tourType?.name]
      return fields.some((value) => String(value || '').toLowerCase().includes(term))
    })
  }, [items, search])

  const kpiItems = useMemo(() => {
    const base = { total: items.length, PENDING: 0, CONFIRMED: 0, CANCELED: 0 }
    for (const row of items) base[row.status] += 1
    return [
      { label: 'Всего заявок', value: base.total },
      { label: 'Ожидают', value: base.PENDING },
      { label: 'Подтверждены', value: base.CONFIRMED },
      { label: 'Отменены', value: base.CANCELED },
    ]
  }, [items])

  const visibleIds = useMemo(() => filteredItems.map((item) => item.id), [filteredItems])
  const allVisibleSelected = useMemo(
    () => visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id)),
    [visibleIds, selectedIds],
  )

  useEffect(() => {
    const visibleSet = new Set(visibleIds)
    setSelectedIds((prev) => prev.filter((id) => visibleSet.has(id)))
  }, [visibleIds])

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      if (allVisibleSelected) return prev.filter((id) => !visibleIds.includes(id))
      return [...new Set([...prev, ...visibleIds])]
    })
  }

  const toggleRow = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const loadCandidates = useCallback(async (booking, { allowTypeChange = false, date = '' } = {}) => {
    if (!booking.schedule?.id) {
      setCandidateSlots([])
      return
    }
    setLoadingCandidates(true)
    try {
      const params = new URLSearchParams()
      params.set('excludeScheduleId', booking.schedule.id)
      if (date) params.set('date', date)
      if (!allowTypeChange) params.set('tourTypeId', String(booking.schedule.tourType.id))
      const data = await authFetch(`/api/admin/slots/candidates?${params.toString()}`)
      setCandidateSlots(data.items || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingCandidates(false)
    }
  }, [])

  const openEditor = (booking) => {
    if (!booking.schedule?.id) {
      setError('Нельзя редактировать перенос: экскурсия уже удалена')
      return
    }

    setEditor({
      id: booking.id,
      fullName: booking.fullName,
      phone: booking.phone,
      scheduleId: booking.schedule.id,
      allowTourTypeChange: false,
    })
    setEditorCandidateDate(toDateFieldValue(booking.schedule.date))
    setEditing(true)
    loadCandidates(booking, { allowTypeChange: false, date: toDateFieldValue(booking.schedule.date) })
  }

  const closeEditor = () => {
    setEditing(false)
    setEditor(EMPTY_EDITOR)
    setEditorCandidateDate('')
    setCandidateSlots([])
  }

  const saveEditor = async () => {
    setError('')
    try {
      await authFetch(`/api/admin/bookings/${editor.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: editor.fullName,
          phone: editor.phone,
          scheduleId: editor.scheduleId || undefined,
          allowTourTypeChange: editor.allowTourTypeChange,
        }),
      })
      setMessage('Заявка обновлена')
      closeEditor()
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const setBookingStatus = async (id, nextStatus) => {
    setError('')
    try {
      await authFetch(`/api/admin/bookings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      setMessage('Статус заявки обновлен')
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const applyBulkStatus = async (nextStatus) => {
    if (!selectedIds.length) {
      setError('Выберите хотя бы одну заявку')
      return
    }

    setError('')
    try {
      const result = await authFetch('/api/admin/bookings/bulk-status', {
        method: 'PATCH',
        body: JSON.stringify({ ids: selectedIds, status: nextStatus }),
      })
      setMessage(`Обновлено заявок: ${result.updatedCount}`)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const setBookingArchived = async (id, nextArchived) => {
    setError('')
    try {
      await authFetch(`/api/admin/bookings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isArchived: nextArchived }),
      })
      setMessage(nextArchived ? 'Заявка перемещена в архив' : 'Заявка возвращена из архива')
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const applyBulkArchive = async (nextArchived) => {
    if (!selectedIds.length) {
      setError('Выберите хотя бы одну заявку')
      return
    }

    setError('')
    try {
      await Promise.all(
        selectedIds.map((id) => authFetch(`/api/admin/bookings/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isArchived: nextArchived }),
        })),
      )
      setMessage(nextArchived ? 'Выбранные заявки перемещены в архив' : 'Выбранные заявки возвращены из архива')
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const askBulkCancel = () => {
    setConfirmState({
      open: true,
      title: 'Массовая отмена заявок',
      message: `Вы уверены, что хотите отменить выбранные заявки: ${selectedIds.length}?`,
      helper: 'Заявки останутся в истории, но работать с ними как с активными уже не получится.',
      confirmLabel: 'Отменить заявки',
      danger: true,
      onConfirm: async () => {
        setConfirmState((v) => ({ ...v, open: false }))
        await applyBulkStatus('CANCELED')
      },
    })
  }

  const askCancel = (id) => {
    setConfirmState({
      open: true,
      title: 'Отменить заявку',
      message: 'Статус заявки будет изменен на «Отменена».',
      helper: 'Если нужно просто убрать заявку из активного списка, используйте архив вместо отмены.',
      confirmLabel: 'Отменить заявку',
      danger: true,
      onConfirm: async () => {
        setConfirmState((v) => ({ ...v, open: false }))
        await setBookingStatus(id, 'CANCELED')
      },
    })
  }

  const askArchive = (id) => {
    setConfirmState({
      open: true,
      title: 'Переместить заявку в архив',
      message: 'Заявка будет скрыта из активных и попадет во вкладку «Архив».',
      helper: 'Это безопасное действие: заявка не удаляется и может быть возвращена позже.',
      confirmLabel: 'Переместить в архив',
      danger: false,
      onConfirm: async () => {
        setConfirmState((v) => ({ ...v, open: false }))
        await setBookingArchived(id, true)
      },
    })
  }

  const askBulkArchive = () => {
    setConfirmState({
      open: true,
      title: 'Массовое архивирование',
      message: `Переместить в архив выбранные заявки: ${selectedIds.length}?`,
      helper: 'Архив полезен для завершенных и неактуальных заявок, когда удаление не требуется.',
      confirmLabel: 'Переместить в архив',
      danger: false,
      onConfirm: async () => {
        setConfirmState((v) => ({ ...v, open: false }))
        await applyBulkArchive(true)
      },
    })
  }

  const logout = () => {
    clearToken()
    navigate('/login')
  }

  return (
    <AdminShell
      title="Заявки"
      subtitle="Поиск, фильтрация, редактирование и перенос заявок между экскурсиями."
      activeRoute="bookings"
      actions={
        <>
          <button type="button" className="btn" onClick={load}>Обновить</button>
          <button type="button" className="btn" onClick={logout}>Выход</button>
        </>
      }
    >
      <section className="admin-workspace" data-tour-id="bookings-main">

        <KpiCards items={kpiItems} loading={loading} />

        <CardSection title="Режим списка">
          <div className="filters-row">
            {Object.entries(SCOPE_LABEL).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`btn${scope === value ? ' btn-primary' : ''}`}
                onClick={() => setScope(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="admin-sub">
            Автоматически в архив попадают: заявки со статусом «Отменена» и заявки с экскурсией на дату раньше сегодняшней.
            Вручную можно переместить в архив кнопкой «Переместить в архив».
          </p>
        </CardSection>

        <CardSection title="Фильтры и поиск" tourId="bookings-filters">
          <p className="admin-sub">Фильтры применяются по кнопке «Применить». Поиск работает по имени, телефону, ID и типу экскурсии.</p>
          <div className="filters-row filters-row--wide">
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUS_LIST.map((value) => (
                <option key={value || 'ALL'} value={value}>{value ? STATUS_LABEL[value] : 'Все статусы'}</option>
              ))}
            </select>
            <DatePickerField value={date} onChange={setDate} placeholder="Дата экскурсии" />
            <input type="text" placeholder="Поиск: имя, телефон, ID, тип" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button type="button" className="btn btn-primary" onClick={load}>Применить</button>
          </div>
        </CardSection>

        <InlineAlert type="success" message={message} onClose={() => setMessage('')} autoHideMs={4000} />
        <InlineAlert type="error" message={error} onClose={() => setError('')} autoHideMs={5000} />
        {loading && <p>Загрузка...</p>}

        {!loading && (
          <CardSection title="Список заявок" subtitle={`Найдено: ${filteredItems.length}`} helper="Открывайте заявку для редактирования и переноса. Вторичные действия доступны через меню строки." tourId="bookings-table">
            <div className="table-mobile-toolbar">
              <label className="inline-check">
                <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAllVisible} />
                Выбрать все заявки в текущем списке
              </label>
            </div>
            <div className="table-wrap table-wrap--responsive">
              <table className="table table--stack-mobile">
                <thead>
                  <tr>
                    <th>
                      <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAllVisible} />
                    </th>
                    <th>Создано</th>
                    <th>Клиент</th>
                    <th>Тип экскурсии</th>
                    <th>Дата и время</th>
                    <th>Участники</th>
                    <th>Статус</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => (
                    <tr key={item.id}>
                      <td data-label="Выбор" className="table-cell-choice">
                        <input type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => toggleRow(item.id)} />
                      </td>
                      <td data-label="Создано">{formatDateTime(item.createdAt)}</td>
                      <td data-label="Клиент" className="booking-client-cell">
                        <div className="booking-client-name">{item.fullName}</div>
                        <div className="muted booking-client-phone">{item.phone}</div>
                      </td>
                      <td data-label="Тип экскурсии">{item.schedule?.tourType?.name || 'Удаленная экскурсия'}</td>
                      <td data-label="Дата и время">{formatSchedule(item.schedule?.date, item.schedule?.startTime)}</td>
                      <td data-label="Участники">{item.participants}</td>
                      <td data-label="Статус"><span className={`status-badge status-${item.status.toLowerCase()}`}>{STATUS_LABEL[item.status] || item.status}</span></td>
                      <td data-label="Действия" className="table-cell-actions">
                        <div className="actions">
                          <button className="btn btn-primary" type="button" onClick={() => openEditor(item)} disabled={!item.schedule?.id}>Перенести</button>
                          <RowActionsMenu
                            actions={[
                              { key: 'pending', label: 'В ожидание', onClick: () => setBookingStatus(item.id, 'PENDING') },
                              { key: 'confirm', label: 'Подтвердить заявку', onClick: () => setBookingStatus(item.id, 'CONFIRMED') },
                              { key: 'cancel', label: 'Отменить заявку', danger: true, onClick: () => askCancel(item.id) },
                              ...(scope === 'ACTIVE'
                                ? [{ key: 'archive', label: 'Переместить в архив', onClick: () => askArchive(item.id) }]
                                : [{ key: 'restore', label: 'Вернуть из архива', onClick: () => setBookingArchived(item.id, false) }]),
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardSection>
        )}
      </section>

      {editing && (
        <div className="modal-backdrop">
          <section className="modal-card modal-card-mobile-full">
            <PageHeader
              title="Редактирование заявки"
              subtitle="Измените имя, телефон и при необходимости перенесите заявку на другую экскурсию."
              actions={<button className="btn" type="button" onClick={closeEditor}>Закрыть</button>}
            />

            <CardSection title="Данные клиента">
              <p className="admin-sub">Оставили только актуальные поля клиента: имя и телефон.</p>
              <div className="filters-row filters-row--wide">
                <input type="text" value={editor.fullName} onChange={(e) => setEditor((v) => ({ ...v, fullName: e.target.value }))} placeholder="ФИО" />
                <input type="tel" value={editor.phone} onChange={(e) => setEditor((v) => ({ ...v, phone: e.target.value }))} placeholder="Телефон" />
              </div>
            </CardSection>

            <CardSection title="Перенос в другую экскурсию">
              <p className="admin-sub">Выберите одну доступную экскурсию. Можно сузить список по дате и при необходимости разрешить смену типа экскурсии.</p>
              <div className="filters-row filters-row--wide">
                <DatePickerField
                  value={editorCandidateDate}
                  onChange={(nextDate) => {
                    setEditorCandidateDate(nextDate)
                    const booking = items.find((item) => item.id === editor.id)
                    if (booking) {
                      loadCandidates(booking, {
                        allowTypeChange: editor.allowTourTypeChange,
                        date: nextDate,
                      })
                    }
                  }}
                  placeholder="Фильтр по дате"
                />
                <label className="inline-check">
                  <input
                    type="checkbox"
                    checked={editor.allowTourTypeChange}
                    onChange={(e) => {
                      const next = e.target.checked
                      setEditor((v) => ({ ...v, allowTourTypeChange: next }))
                      const booking = items.find((item) => item.id === editor.id)
                      if (booking) {
                        loadCandidates(booking, {
                          allowTypeChange: next,
                          date: editorCandidateDate,
                        })
                      }
                    }}
                  />
                  Разрешить смену типа экскурсии при переносе
                </label>
                {loadingCandidates && <span className="muted">Загрузка доступных экскурсий...</span>}
              </div>

              <div className="table-wrap table-wrap--responsive">
                <table className="table table--stack-mobile">
                  <thead>
                    <tr>
                      <th></th>
                      <th>Дата</th>
                      <th>Время</th>
                      <th>Тип</th>
                      <th>Свободно</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidateSlots.map((slot) => (
                      <tr key={slot.id}>
                        <td data-label="Выбор" className="table-cell-choice">
                          <input
                            type="radio"
                            checked={editor.scheduleId === slot.id}
                            onChange={() => setEditor((v) => ({ ...v, scheduleId: slot.id }))}
                          />
                        </td>
                        <td data-label="Дата">{new Date(slot.date).toLocaleDateString('ru-RU')}</td>
                        <td data-label="Время">{slot.startTime}</td>
                        <td data-label="Тип">{slot.tourTypeName}</td>
                        <td data-label="Свободно">{slot.freeSpots}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!loadingCandidates && !candidateSlots.length && (
                <p className="admin-sub">Нет доступных экскурсий для выбранного фильтра.</p>
              )}

              <div className="filters-row">
                <button className="btn btn-primary" type="button" onClick={saveEditor}>Сохранить изменения</button>
                <button className="btn" type="button" onClick={closeEditor}>Отмена</button>
              </div>
            </CardSection>
          </section>
        </div>
      )}

      <StickyBulkBar selectedCount={selectedIds.length} entityLabel="заявок">
        <button className="btn" type="button" onClick={() => applyBulkStatus('PENDING')}>В ожидание</button>
        <button className="btn btn-success" type="button" onClick={() => applyBulkStatus('CONFIRMED')}>Подтвердить заявки</button>
        <button className="btn btn-danger" type="button" onClick={askBulkCancel}>Отменить заявки</button>
        {scope === 'ACTIVE' && (
          <button className="btn" type="button" onClick={askBulkArchive}>Переместить в архив</button>
        )}
        {scope === 'ARCHIVE' && (
          <button className="btn" type="button" onClick={() => applyBulkArchive(false)}>Вернуть из архива</button>
        )}
      </StickyBulkBar>

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        helper={confirmState.helper}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm || (() => setConfirmState((v) => ({ ...v, open: false })))}
        onCancel={() => setConfirmState((v) => ({ ...v, open: false }))}
      />
    </AdminShell>
  )
}
