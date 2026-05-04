export function getStoredUser() {
  const raw = localStorage.getItem('user')
  if (!raw) return null

  try {
    return JSON.parse(raw)
  } catch (error) {
    console.error('parse user failed', error)
    return null
  }
}

export function isAdminLoggedIn() {
  const user = getStoredUser()
  return Boolean(localStorage.getItem('token') && user?.role === 'admin')
}
