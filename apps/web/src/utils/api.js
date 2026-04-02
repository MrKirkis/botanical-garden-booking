const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const detailMessage = data?.details?.fieldErrors
      ? Object.values(data.details.fieldErrors).flat().filter(Boolean).join(', ')
      : ''
    const message = detailMessage ? `${data.error || 'Request failed'}: ${detailMessage}` : (data.error || 'Request failed')
    const error = new Error(message)
    error.status = response.status
    error.details = data.details
    throw error
  }

  return data
}

export const api = {
  getTours() {
    return request('/tours')
  },
  getAvailableDates({ month, tourTypeId }) {
    return request(`/slots/available-dates?month=${month}&tourTypeId=${tourTypeId}`)
  },
  getSlots({ date, tourTypeId }) {
    return request(`/slots?date=${date}&tourTypeId=${tourTypeId}`)
  },
  createBooking(payload) {
    return request('/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
  cancelBooking(bookingId) {
    return request(`/bookings/${bookingId}`, {
      method: 'DELETE',
    })
  },
}
