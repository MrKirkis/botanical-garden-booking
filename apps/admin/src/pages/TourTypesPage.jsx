import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authFetch, clearToken } from '../lib/auth'
import KpiCards from '../components/admin/KpiCards'
import CardSection from '../components/admin/CardSection'
import InlineAlert from '../components/admin/InlineAlert'
import ConfirmDialog from '../components/admin/ConfirmDialog'
import AdminShell from '../components/admin/AdminShell'

const EMPTY_FORM = {
  id: null,
  name: '',
  description: '',
  maxPeople: 15,
  isActive: true,
}

export default function TourTypesPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editing, setEditing] = useState(false)
  const [confirmState, setConfirmState] = useState({ open: false, title: '', message: '', onConfirm: null, danger: false, confirmLabel: 'Подтвердить' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await authFetch('/api/admin/tour-types')
      setItems(data.items || [])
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
  }, [navigate])

  useEffect(() => {
    authFetch('/api/admin/me')
      .then(load)
      .catch(() => {
        clearToken()
        navigate('/login')
      })
  }, [load, navigate])

  const kpiItems = useMemo(() => {
    const active = items.filter((item) => item.isActive).length
    const slots = items.reduce((sum, item) => sum + Number(item.slotsCount || 0), 0)
    const bookings = items.reduce((sum, item) => sum + Number(item.activeBookingsCount || 0), 0)
    return [
      { label: 'Типов экскурсий', value: items.length },
      { label: 'Активных типов', value: active },
      { label: 'Всего экскурсий', value: slots },
      { label: 'Активных заявок', value: bookings },
    ]
  }, [items])

  const openCreate = () => {
    setEditing(false)
    setForm(EMPTY_FORM)
  }

  const openEdit = (item) => {
    setEditing(true)
    setForm({
      id: item.id,
      name: item.name,
      description: item.description,
      maxPeople: item.maxPeople,
      isActive: item.isActive,
    })
  }

  const save = async () => {
    setError('')
    setMessage('')
    try {
      if (editing && form.id) {
        await authFetch(`/api/admin/tour-types/${form.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: form.name,
            description: form.description,
            maxPeople: Number(form.maxPeople),
            isActive: Boolean(form.isActive),
          }),
        })
        setMessage('Тип экскурсии обновлен')
      } else {
        await authFetch('/api/admin/tour-types', {
          method: 'POST',
          body: JSON.stringify({
            name: form.name,
            description: form.description,
            maxPeople: Number(form.maxPeople),
            isActive: Boolean(form.isActive),
          }),
        })
        setMessage('Тип экскурсии создан')
      }
      setForm(EMPTY_FORM)
      setEditing(false)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const toggleActive = async (item) => {
    try {
      await authFetch(`/api/admin/tour-types/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      })
      setMessage('Статус типа экскурсии обновлен')
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const askRemoveType = (item) => {
    setConfirmState({
      open: true,
      title: 'Удалить тип экскурсии',
      message: `Все экскурсии типа «${item.name}» будут удалены, активные заявки будут отменены.`,
      confirmLabel: 'Удалить полностью',
      danger: true,
      onConfirm: async () => {
        setConfirmState((v) => ({ ...v, open: false }))
        try {
          const result = await authFetch(`/api/admin/tour-types/${item.id}`, { method: 'DELETE' })
          setMessage(`Тип удален. Экскурсий: ${result.deletedSchedulesCount}, отменено заявок: ${result.canceledBookingsCount}`)
          await load()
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
      title="Типы экскурсий"
      subtitle="Создание и настройка типов экскурсий для сайта и заявок."
      activeRoute="tour-types"
      actions={
        <>
          <button type="button" className="btn" onClick={load}>Обновить</button>
          <button type="button" className="btn" onClick={logout}>Выход</button>
        </>
      }
    >
      <section className="admin-workspace">
        <CardSection
          title="Когда использовать этот экран"
          helper="Здесь управляются типы экскурсий: видимость на сайте, размер группы и описание."
          className="screen-helper"
        >
          <p className="admin-sub" data-tour-id="types-helper">Удаление типа выполняйте только после проверки связанных экскурсий и заявок.</p>
        </CardSection>

        <KpiCards items={kpiItems} />

        <CardSection title={editing ? 'Редактирование типа' : 'Новый тип экскурсии'}>
          <p className="admin-sub">Изменения влияют на доступность типа при создании новых заявок и экскурсий.</p>
          <div className="filters-row filters-row--wide" data-tour-id="types-form">
            <input type="text" placeholder="Название" value={form.name} onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))} />
            <input type="text" placeholder="Описание" value={form.description} onChange={(e) => setForm((v) => ({ ...v, description: e.target.value }))} />
            <input type="number" min="1" max="1000" value={form.maxPeople} onChange={(e) => setForm((v) => ({ ...v, maxPeople: e.target.value }))} />
            <label className="inline-check">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((v) => ({ ...v, isActive: e.target.checked }))} />
              Активен на сайте
            </label>
            <button type="button" className="btn btn-primary" onClick={save}>{editing ? 'Сохранить' : 'Создать'}</button>
            {editing && <button type="button" className="btn" onClick={openCreate}>Отмена</button>}
          </div>
        </CardSection>

        <InlineAlert type="success" message={message} onClose={() => setMessage('')} autoHideMs={4000} />
        <InlineAlert type="error" message={error} onClose={() => setError('')} autoHideMs={5000} />
        {loading && <p>Загрузка...</p>}

        {!loading && (
          <CardSection title="Список типов">
            <p className="admin-sub">Деактивация скрывает тип на сайте. Полное удаление также удаляет связанные экскурсии и отменяет активные заявки.</p>
            <div className="table-wrap" data-tour-id="types-table">
              <table className="table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Название</th>
                    <th>Описание</th>
                    <th>Макс. группа</th>
                    <th>Статус</th>
                    <th>Экскурсии</th>
                    <th>Активные заявки</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>
                      <td>{item.name}</td>
                      <td>{item.description}</td>
                      <td>{item.maxPeople}</td>
                      <td>{item.isActive ? 'Активен' : 'Отключен'}</td>
                      <td>{item.slotsCount}</td>
                      <td>{item.activeBookingsCount}</td>
                      <td className="actions">
                        <button type="button" className="btn btn-primary" onClick={() => openEdit(item)}>Изменить</button>
                        <button type="button" className="btn" onClick={() => toggleActive(item)}>
                          {item.isActive ? 'Деактивировать' : 'Активировать'}
                        </button>
                        <button type="button" className="btn btn-danger" onClick={() => askRemoveType(item)}>Удалить полностью</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardSection>
        )}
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
