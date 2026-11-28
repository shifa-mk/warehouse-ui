import { FormEvent, useEffect, useState } from 'react'
import { api, hasToken, setToken, User } from './api'
import { DashboardPage, MapPage, ShuttlePage, UsersPage } from './pages'

function Login({ onLogin }: { onLogin: (u: User) => void }) {
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true); setErr('')
    try {
      const r = await api('/auth/login/', 'POST', { username: f.get('username'), password: f.get('password') })
      setToken(r.token); onLogin(r.user)
    } catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <main className="card login">
      <h1>Warehouse sign in</h1>
      <form onSubmit={submit}>
        <label htmlFor="username">Username</label>
        <input id="username" name="username" autoComplete="username" required />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
        {err && <p role="alert" className="err">{err}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  )
}

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(!hasToken())
  const [tab, setTab] = useState(location.hash.slice(1) || 'map')

  useEffect(() => {
    if (hasToken()) api<User>('/auth/me/').then(setUser).catch(() => {}).finally(() => setReady(true))
    const expired = () => setUser(null)
    window.addEventListener('session-expired', expired)
    return () => window.removeEventListener('session-expired', expired)
  }, [])

  if (!ready) return <p className="center">Loading…</p>
  if (!user) return <Login onLogin={setUser} />

  const tabs = [
    ['map', 'Map', true],
    ['shuttle', 'Shuttle', true],
    ['dashboard', 'Dashboard', user.role !== 'technician'],
    ['users', 'Users', user.role === 'admin'],
  ].filter(t => t[2]) as [string, string, boolean][]
  const active = tabs.some(t => t[0] === tab) ? tab : 'map'
  const go = (t: string) => { setTab(t); location.hash = t }
  const logout = () => { api('/auth/logout/', 'POST').catch(() => {}); setToken(null); setUser(null) }

  return (
    <>
      <header className="bar">
        <nav aria-label="Main">
          {tabs.map(([id, label]) => (
            <button key={id} className={active === id ? 'tab on' : 'tab'} aria-current={active === id} onClick={() => go(id)}>{label}</button>
          ))}
        </nav>
        <span className="who">{user.username} <em>({user.role})</em> <button onClick={logout}>Log out</button></span>
      </header>
      <main>
        {active === 'map' && <MapPage user={user} />}
        {active === 'shuttle' && <ShuttlePage />}
        {active === 'dashboard' && <DashboardPage />}
        {active === 'users' && <UsersPage me={user} />}
      </main>
    </>
  )
}
