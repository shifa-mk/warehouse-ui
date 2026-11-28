import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, Loc, Pallet, User } from './api'

const fmt = (s: string) => new Date(s).toLocaleString()
type Note = { ok: boolean; text: string } | null

function usePoll<T>(path: string, ms: number) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    try { setData(await api<T>(path)); setError('') } catch (e: any) { setError(e.message) }
  }, [path])
  useEffect(() => { reload(); const t = setInterval(reload, ms); return () => clearInterval(t) }, [reload, ms])
  return { data, error, reload }
}

const LABEL = { free: 'Free', occupied: 'Occupied', transfer: 'Transfer point' }

/* ---------- Map ---------- */
export function MapPage({ user }: { user: User }) {
  const { data, error, reload } = usePoll<{ locations: Loc[]; summary: any }>('/locations/', 4000) // polling => other sessions visible <5s
  const [sel, setSel] = useState<string | null>(null)
  const [dlg, setDlg] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [note, setNote] = useState<Note>(null)
  const canOp = user.role !== 'auditor'
  const locs = data?.locations ?? []
  const cur = locs.find(l => l.code === sel)

  async function unload() {
    setConfirm(false)
    try { const r = await api('/operations/unload/', 'POST', { location: sel }); setNote({ ok: true, text: r.detail }) }
    catch (e: any) { setNote({ ok: false, text: e.message }) }
    reload()
  }

  return (
    <div className="map-page">
      <section>
        <div className="row">
          <h1>Warehouse map</h1>
          {data && <span data-testid="summary">{data.summary.occupied} occupied · {data.summary.free} free of {data.summary.total_storage}</span>}
          {canOp && <button className="primary" onClick={() => { setDlg(true); setNote(null) }}>Load pallet</button>}
        </div>
        {error && <p role="alert" className="err">Connection problem: {error} (showing last known state)</p>}
        {note && <p role={note.ok ? 'status' : 'alert'} className={note.ok ? 'ok' : 'err'}>{note.text}</p>}
        <div className="grid">
          {locs.map(l => (
            <button key={l.code} data-testid={`cell-${l.code}`} aria-label={`${l.code} ${LABEL[l.state]}`}
              aria-pressed={sel === l.code} className={`cell ${l.state} ${sel === l.code ? 'sel' : ''}`}
              onClick={() => { setSel(l.code); setConfirm(false) }}>
              <b>{l.code}</b><span>{LABEL[l.state]}</span>
            </button>
          ))}
        </div>
        <ul className="legend" aria-label="Legend">
          <li><i className="sw free" /> Free</li><li><i className="sw occupied" /> Occupied</li><li><i className="sw transfer" /> A1 transfer point</li>
        </ul>
      </section>
      <aside className="card" aria-live="polite">
        <h2>{cur ? `Location ${cur.code}` : 'Details'}</h2>
        {!cur && <p>Select a location.</p>}
        {cur?.state === 'transfer' && <p>Transfer point: pallets enter and leave here. It holds no stock.</p>}
        {cur?.state === 'free' && <>
          <p>Free storage location.</p>
          {canOp && <button onClick={() => { setDlg(true); setNote(null) }}>Load here</button>}
        </>}
        {cur?.pallet && <>
          <dl data-testid="pallet-details">
            <dt>Pallet</dt><dd>{cur.pallet.pallet_number}</dd>
            <dt>Barcode</dt><dd>{cur.pallet.barcode}</dd>
            <dt>Product</dt><dd>{cur.pallet.product_name}</dd>
            <dt>Quantity</dt><dd>{cur.pallet.quantity}</dd>
            <dt>Loaded</dt><dd>{fmt(cur.pallet.loaded_at)} by {cur.pallet.loaded_by ?? 'n/a'}</dd>
          </dl>
          {canOp && (confirm
            ? <div className="row"><button className="danger" onClick={unload}>Confirm unload</button><button onClick={() => setConfirm(false)}>Cancel</button></div>
            : <button className="danger" onClick={() => setConfirm(true)}>Unload</button>)}
        </>}
      </aside>
      {dlg && <LoadDialog locs={locs} initial={cur?.state === 'free' ? cur.code : ''} onClose={() => setDlg(false)}
        onDone={t => { setDlg(false); setNote({ ok: true, text: t }); reload() }} />}
    </div>
  )
}

function LoadDialog({ locs, initial, onClose, onDone }: { locs: Loc[]; initial: string; onClose: () => void; onDone: (t: string) => void }) {
  const free = locs.filter(l => l.state === 'free')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true); setErr('')
    try {
      const r = await api('/operations/load/', 'POST', {
        pallet_number: f.get('pallet_number'), barcode: f.get('barcode'), product_name: f.get('product_name'),
        quantity: Number(f.get('quantity')), location: f.get('location'),
      })
      onDone(r.detail)
    } catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="overlay">
      <form className="card dialog" role="dialog" aria-modal="true" aria-labelledby="ld-title" onSubmit={submit}>
        <h2 id="ld-title">Load pallet</h2>
        <label htmlFor="pallet_number">Pallet number</label><input id="pallet_number" name="pallet_number" maxLength={32} required />
        <label htmlFor="barcode">Barcode</label><input id="barcode" name="barcode" maxLength={64} required />
        <label htmlFor="product_name">Item / product name</label><input id="product_name" name="product_name" maxLength={120} required />
        <label htmlFor="quantity">Quantity</label><input id="quantity" name="quantity" type="number" min={1} max={100000} step={1} required />
        <label htmlFor="location">Destination</label>
        <select id="location" name="location" defaultValue={initial || free[0]?.code} required>
          {free.map(l => <option key={l.code} value={l.code}>{l.code}</option>)}
        </select>
        {free.length === 0 && <p className="err">The warehouse is full.</p>}
        {err && <p role="alert" className="err">{err}</p>}
        <div className="row"><button className="primary" disabled={busy || free.length === 0}>{busy ? 'Loading…' : 'Load'}</button>
          <button type="button" onClick={onClose}>Cancel</button></div>
      </form>
    </div>
  )
}

/* ---------- Shuttle ---------- */
export function ShuttlePage() {
  const { data, error } = usePoll<{ identifier: string; status: string; battery_percent: number; updated_at: string }>('/shuttle/', 10000)
  return (
    <section className="card">
      <h1>Shuttle</h1>
      {error && <p role="alert" className="err">{error}</p>}
      {data && <dl data-testid="shuttle">
        <dt>Identifier</dt><dd>{data.identifier}</dd>
        <dt>Status</dt><dd style={{ textTransform: 'capitalize' }}>{data.status}</dd>
        <dt>Battery</dt><dd>{data.battery_percent}%<div className="bar-bg"><div className="bar-fg" style={{ width: `${data.battery_percent}%` }} /></div></dd>
        <dt>Updated</dt><dd>{fmt(data.updated_at)}</dd>
      </dl>}
    </section>
  )
}

/* ---------- Dashboard (auditor/admin) ---------- */
export function DashboardPage() {
  const { data: d, error } = usePoll<any>('/dashboard/', 10000)
  if (error && !d) return <p role="alert" className="err">{error}</p>
  if (!d) return <p>Loading…</p>
  const s = d.stats
  const hist = d.history.map((h: any) => ({ ...h, label: h.date.slice(5) }))
  return (
    <div>
      <h1>Auditor dashboard</h1>
      <div className="stats">
        {[['Occupied', s.occupied], ['Free', s.free], ['Utilisation', `${s.occupancy_percent}%`], ['Units in stock', s.total_units_in_stock],
          ['Loads today', s.loads_today], ['Unloads today', s.unloads_today]].map(([k, v]) =>
          <div className="card stat" key={k as string}><small>{k}</small><b data-testid={`stat-${k}`}>{v}</b></div>)}
      </div>
      <section className="card">
        <h2>Occupancy, last 7 days</h2>
        <p className="muted">Occupied storage locations at the end of each day (today is live). Free = 24 − occupied. Earlier days are sample data.</p>
        <div style={{ height: 260 }}>
          <ResponsiveContainer>
            <BarChart data={hist}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" /><YAxis allowDecimals={false} /><Tooltip /><Legend />
              <Bar dataKey="occupied" name="Occupied" stackId="a" fill="#c0392b" /><Bar dataKey="free" name="Free" stackId="a" fill="#2e9e5b" /></BarChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="card"><h2>Longest-stored pallets</h2><Table head={['Location', 'Pallet', 'Product', 'Qty', 'Loaded']}
        rows={d.longest_stored_pallets.map((p: Pallet) => [p.location, p.pallet_number, p.product_name, p.quantity, fmt(p.loaded_at)])} /></section>
      <section className="card"><h2>Recent operations</h2><Table head={['When', 'Action', 'Pallet', 'Location', 'User']}
        rows={d.recent_operations.map((o: any) => [fmt(o.timestamp), o.action, o.pallet_number, o.location_code, o.username || 'n/a'])} /></section>
    </div>
  )
}

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="scroll"><table><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.length ? rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>) : <tr><td colSpan={head.length}>None</td></tr>}</tbody></table></div>
  )
}

/* ---------- User admin ---------- */
export function UsersPage({ me }: { me: User }) {
  const { data: users, reload } = usePoll<User[]>('/users/', 15000)
  const [note, setNote] = useState<Note>(null)
  const [pwFor, setPwFor] = useState<number | null>(null)

  async function act(fn: () => Promise<unknown>, ok: string) {
    try { await fn(); setNote({ ok: true, text: ok }); setPwFor(null) } catch (e: any) { setNote({ ok: false, text: e.message }) }
    reload()
  }
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget, f = new FormData(form)
    await act(() => api('/users/', 'POST', { username: f.get('username'), password: f.get('password'), role: f.get('role') }), `User ${f.get('username')} created.`)
    form.reset()
  }
  async function resetPw(e: FormEvent<HTMLFormElement>, u: User) {
    e.preventDefault()
    const pw = new FormData(e.currentTarget).get('password')
    await act(() => api(`/users/${u.id}/set-password/`, 'POST', { password: pw }), `Password for ${u.username} updated.`)
  }

  return (
    <div>
      <h1>Users</h1>
      {note && <p role={note.ok ? 'status' : 'alert'} className={note.ok ? 'ok' : 'err'}>{note.text}</p>}
      <form className="card" onSubmit={create}>
        <h2>Create user</h2>
        <label htmlFor="nu">Username</label><input id="nu" name="username" required />
        <label htmlFor="np">Password (12–128 chars, no spaces)</label><input id="np" name="password" type="password" required autoComplete="new-password" />
        <label htmlFor="nr">Role</label><select id="nr" name="role"><option value="technician">Technician</option><option value="auditor">Auditor</option></select>
        <button className="primary">Create</button>
      </form>
      <section className="card scroll"><table><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {(users ?? []).map(u => {
          const locked = u.role === 'admin'
          return (
            <tr key={u.id} data-testid={`user-${u.username}`}>
              <td>{u.username}</td>
              <td>{locked ? 'admin' : <select aria-label={`Role for ${u.username}`} value={u.role}
                onChange={e => act(() => api(`/users/${u.id}/`, 'PATCH', { role: e.target.value }), `Role for ${u.username} updated.`)}>
                <option value="technician">technician</option><option value="auditor">auditor</option></select>}</td>
              <td>{u.is_active ? 'Active' : 'Removed'}</td>
              <td>
                {pwFor === u.id
                  ? <form className="row" onSubmit={e => resetPw(e, u)}><input name="password" type="password" aria-label={`New password for ${u.username}`} required autoComplete="new-password" /><button>Save</button><button type="button" onClick={() => setPwFor(null)}>Cancel</button></form>
                  : <div className="row">
                    {(!locked || u.id === me.id) && <button onClick={() => setPwFor(u.id)}>Reset password</button>}
                    {!locked && (u.is_active
                      ? <button className="danger" onClick={() => act(() => api(`/users/${u.id}/`, 'DELETE'), `Access removed for ${u.username}.`)}>Remove access</button>
                      : <button onClick={() => act(() => api(`/users/${u.id}/`, 'PATCH', { is_active: true }), `Access restored for ${u.username}.`)}>Restore</button>)}
                  </div>}
              </td>
            </tr>
          )
        })}
      </tbody></table></section>
    </div>
  )
}
