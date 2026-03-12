import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authFetch, clearToken } from '../lib/auth'
import KpiCards from '../components/admin/KpiCards'
import CardSection from '../components/admin/CardSection'
import InlineAlert from '../components/admin/InlineAlert'
import DatePickerField from '../components/admin/DatePickerField'
import ConfirmDialog from '../components/admin/ConfirmDialog'
import AdminShell from '../components/admin/AdminShell'

function localDateKey(value) {
  const d = new Date(value)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function SchedulesPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [tourTypes, setTourTypes] = useState([])
  const [date, setDate] = useState('')
  const [tourTypeId, setTourTypeId] = useState('')
  const [drafts, setDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [confirmState, setConfirmState] = useState({ open: false, title: '', message: '', onConfirm: null, danger: false, confirmLabel: 'Подтвердить' })

  const loadTours = useCallback(async () => {
    const data = await authFetch('/api/tours')
    setTourTypes(data.items || [])
  }, [])

  const loadSchedules = useCallback(async () => {
    const params = new URLSearchParams()
    if (date) params.set('date', date)
    if (tourTypeId) params.set('tourTypeId', tourTypeId)
    const data = await authFetch(`/api/admin/schedules${params.toString() ? `?${params.toString()}` : ''}`)
    setItems(data.items || [])
  }, [date, tourTypeId])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      await Promise.all([loadTours(), loadSchedules()])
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
  }, [loadTours, loadSchedules, navigate])

  useEffect(() => {
    authFetch('/api/admin/me')
      .then(loadAll)
      .catch(() => {
        clearToken()
        navigate('/login')
      })
  }, [loadAll, navigate])

  const grouped = useMemo(() => {
    const map = new Map()
    for (const row of items) {
      const key = localDateKey(row.date)
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(row)
    }
    return [...map.entries()]
  }, [items])

  const kpiItems = useMemo(() => {
    const totalSlots = items.length
    const totalCapacity = items.reduce((sum, item) => sum + Number(item.capacity || 0), 0)
    const totalBooked = items.reduce((sum, item) => sum + Number(item.bookedCount || 0), 0)
    return [
      { label: 'Экскурсий', value: totalSlots },
      { label: 'Всего мест', value: totalCapacity },
      { label: 'Занятые места', value: totalBooked },
      { label: 'Свободные места', value: Math.max(totalCapacity - totalBooked, 0) },
    ]
  }, [items])

  const updateDraft = (id, field, value) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), [field]: value } }))
  }

  const save = async (item) => {
    const draft = drafts[item.id] || {}
    const capacity = Number(draft.capacity ?? item.capacity)
    const priceBase = Number(draft.priceBase ?? item.priceBase)
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) return setError('Вместимость должна быть от 1 до 10000')
    if (!Number.isFinite(priceBase) || priceBase < 0 || priceBase > 100000) return setError('Цена должна быть от 0 до 100000')

    try {
      await authFetch(`/api/admin/schedules/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ capacity, priceBase }),
      })
      setMessage('Экскурсия обновлена')
      await loadSchedules()
    } catch (err) {
      setError(err.message)
    }
  }

  const askRemove = (id) => {
    setConfirmState({
      open: true,
      title: 'Удаление экскурсии',
      message: 'Экскурсия будет удалена без возможности восстановления. Связанные заявки будут затронуты по правилам системы.',
      confirmLabel: 'Удалить экскурсию',
      danger: true,
      onConfirm: async () => {
        setConfirmState((v) => ({ ...v, open: false }))
        try {
          await authFetch(`/api/admin/schedules/${id}`, { method: 'DELETE' })
          setMessage('Экскурсия удалена')
          await loadSchedules()
        } catch (err) {
          setError(err.message)
        }
      },
    })
  }

  const logout = () => {
    clearToken()
    navigate('/login')
  }

  return (
    <AdminShell
      title="Экскурсии"
      subtitle="Редактирование экскурсий по дате и типу."
      activeRoute="schedules"
      actions={
        <>
          <button className="btn" type="button" onClick={loadAll}>Обновить</button>
          <button className="btn" type="button" onClick={logout}>Выход</button>
        </>
      }
    >
      <section className="admin-workspace">
        <CardSection
          title="Когда использовать этот экран"
          helper="Этот раздел подходит для точечных правок: вместимость, цена и удаление конкретных экскурсий."
          className="screen-helper"
        >
          <p className="admin-sub" data-tour-id="schedules-helper">Если нужно массово менять дни и диапазоны, используйте «Управление днями».</p>
        </CardSection>

        <KpiCards items={kpiItems} />

        <CardSection title="Фильтры">
          <p className="admin-sub">Выберите дату и тип экскурсии, затем нажмите «Применить».</p>
          <div className="filters-row" data-tour-id="schedules-filters">
            <DatePickerField value={date} onChange={setDate} />
            <select value={tourTypeId} onChange={(e) => setTourTypeId(e.target.value)}>
              <option value="">Все типы экскурсий</option>
              {tourTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <button type="button" className="btn btn-primary" onClick={loadAll}>Применить</button>
          </div>
        </CardSection>

        <InlineAlert type="success" message={message} onClose={() => setMessage('')} autoHideMs={4000} />
        <InlineAlert type="error" message={error} onClose={() => setError('')} autoHideMs={5000} />
        {loading && <p>Загрузка...</p>}

        {!loading && grouped.map(([groupDate, rows]) => (
          <CardSection key={groupDate} title={new Date(groupDate).toLocaleDateString('ru-RU')}>
            <p className="admin-sub">Изменяйте вместимость и цену прямо в таблице, затем сохраняйте по строке.</p>
            <div className="table-wrap" data-tour-id="schedules-table">
              <table className="table">
                <thead>
                  <tr>
                    <th>Время</th>
                    <th>Тип</th>
                    <th>Занято мест</th>
                    <th>Вместимость</th>
                    <th>Свободно</th>
                    <th>Цена</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => {
                    const currentCapacity = Number(drafts[item.id]?.capacity ?? item.capacity)
                    return (
                      <tr key={item.id}>
                        <td>{item.startTime}</td>
                        <td>{item.tourType.name}</td>
                        <td>{item.bookedCount}</td>
                        <td><input type="number" min="1" max="10000" value={drafts[item.id]?.capacity ?? item.capacity} onChange={(e) => updateDraft(item.id, 'capacity', e.target.value)} /></td>
                        <td>{Math.max(currentCapacity - Number(item.bookedCount || 0), 0)}</td>
                        <td><input type="number" min="0" max="100000" value={drafts[item.id]?.priceBase ?? Number(item.priceBase)} onChange={(e) => updateDraft(item.id, 'priceBase', e.target.value)} /></td>
                        <td className="actions">
                          <button className="btn btn-primary" type="button" onClick={() => save(item)}>Сохранить</button>
                          <button className="btn btn-danger" type="button" onClick={() => askRemove(item.id)}>Удалить</button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </CardSection>
        ))}
      </section>

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm || (() => setConfirmState((v) => ({ ...v, open: false })))}
        onCancel={() => setConfirmState((v) => ({ ...v, open: false }))}
      />
    </AdminShell>
  )
}
