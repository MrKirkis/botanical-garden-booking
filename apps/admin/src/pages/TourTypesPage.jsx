import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authFetch, clearToken } from '../lib/auth'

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
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const removeType = async (item) => {
    const confirmText = `Удалить тип «${item.name}» полностью? Это удалит все его слоты и отменит активные брони.`
    if (!window.confirm(confirmText)) return
    try {
      const result = await authFetch(`/api/admin/tour-types/${item.id}`, { method: 'DELETE' })
      setMessage(`Тип удален. Слотов: ${result.deletedSchedulesCount}, отменено бронирований: ${result.canceledBookingsCount}`)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const logout = () => {
    clearToken()
    navigate('/login')
  }

  return (
    <main className="admin-page">
      <section className="admin-card">
        <header className="admin-header">
          <div>
            <h1>Типы экскурсий</h1>
            <p className="admin-sub">Создание, редактирование и полное удаление типов.</p>
          </div>
          <div className="top-nav">
            <Link to="/bookings">Брони</Link>
            <Link to="/day-management">Управление днями</Link>
            <Link to="/schedules">Слоты</Link>
            <Link to="/tour-types" className="active">Типы экскурсий</Link>
            <button type="button" className="btn" onClick={load}>Обновить</button>
            <button type="button" className="btn" onClick={logout}>Выход</button>
          </div>
        </header>

        <section className="panel">
          <h3>{editing ? 'Редактирование типа' : 'Новый тип экскурсии'}</h3>
          <div className="filters-row filters-row--wide">
            <input type="text" placeholder="Название" value={form.name} onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))} />
            <input type="text" placeholder="Описание" value={form.description} onChange={(e) => setForm((v) => ({ ...v, description: e.target.value }))} />
            <input type="number" min="1" max="1000" value={form.maxPeople} onChange={(e) => setForm((v) => ({ ...v, maxPeople: e.target.value }))} />
            <label className="inline-check">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((v) => ({ ...v, isActive: e.target.checked }))} />
              Активен на клиенте
            </label>
            <button type="button" className="btn btn-primary" onClick={save}>{editing ? 'Сохранить' : 'Создать'}</button>
            {editing && <button type="button" className="btn" onClick={openCreate}>Отмена</button>}
          </div>
        </section>

        {message && <p className="admin-sub">{message}</p>}
        {error && <p className="admin-error">{error}</p>}
        {loading && <p>Загрузка...</p>}

        {!loading && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Название</th>
                  <th>Описание</th>
                  <th>Макс. группа</th>
                  <th>Статус</th>
                  <th>Слоты</th>
                  <th>Активные брони</th>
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
                      <button type="button" className="btn btn-primary" onClick={() => openEdit(item)}>Редактировать</button>
                      <button type="button" className="btn" onClick={() => toggleActive(item)}>
                        {item.isActive ? 'Деактивировать' : 'Активировать'}
                      </button>
                      <button type="button" className="btn btn-danger" onClick={() => removeType(item)}>Удалить полностью</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}
