import { expect, Page, test } from '@playwright/test'

const API = (process.env.API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '')
const cred = (role: 'ADMIN' | 'AUDITOR' | 'TECHNICIAN') => ({
  username: process.env[`EVAL_${role}_USERNAME`] || `demo_${role.toLowerCase()}`,
  password: process.env[`EVAL_${role}_PASSWORD`] || '',
})

async function login(page: Page, role: 'ADMIN' | 'AUDITOR' | 'TECHNICIAN') {
  const c = cred(role)
  expect(c.password, `EVAL_${role}_PASSWORD must be set`).not.toBe('')
  await page.goto('/')
  await page.getByLabel('Username').fill(c.username)
  await page.getByLabel('Password').fill(c.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
}

test('technician loads a pallet, sees it on the map, rejects a duplicate, then unloads it', async ({ page }) => {
  const id = Date.now().toString(36).toUpperCase()
  await login(page, 'TECHNICIAN')
  await page.getByRole('button', { name: 'Load pallet' }).click()
  const dlg = page.getByRole('dialog')
  const dest = await dlg.getByLabel('Destination').inputValue() // first free cell: robust to existing data
  await dlg.getByLabel('Pallet number').fill(`T-${id}`)
  await dlg.getByLabel('Barcode').fill(`BC${id}`)
  await dlg.getByLabel('Item / product name').fill('Playwright widget')
  await dlg.getByLabel('Quantity').fill('7')
  await dlg.getByRole('button', { name: 'Load', exact: true }).click()
  await expect(page.getByRole('status')).toContainText(`T-${id} loaded to ${dest}`)

  const cell = page.getByTestId(`cell-${dest}`)
  await expect(cell).toContainText('Occupied')
  await cell.click()
  await expect(page.getByTestId('pallet-details')).toContainText(`T-${id}`)

  // same pallet number again => validation error shown, dialog stays open
  await page.getByRole('button', { name: 'Load pallet' }).click()
  await dlg.getByLabel('Pallet number').fill(`T-${id}`)
  await dlg.getByLabel('Barcode').fill(`BX${id}`)
  await dlg.getByLabel('Item / product name').fill('Dup')
  await dlg.getByLabel('Quantity').fill('1')
  await dlg.getByRole('button', { name: 'Load', exact: true }).click()
  await expect(dlg.getByRole('alert')).toContainText('already in the warehouse')
  await dlg.getByRole('button', { name: 'Cancel' }).click()

  await cell.click()
  await page.getByRole('button', { name: 'Unload' }).click()
  await page.getByRole('button', { name: 'Confirm unload' }).click()
  await expect(page.getByRole('status')).toContainText('unloaded')
  await expect(cell).toContainText('Free')
})

test('auditor is read-only in the UI and the API enforces it', async ({ page, request }) => {
  await login(page, 'AUDITOR')
  await expect(page.getByRole('button', { name: 'Load pallet' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Users' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Dashboard' }).click()
  await expect(page.getByText('Occupancy, last 7 days')).toBeVisible()

  const c = cred('AUDITOR')
  const r = await request.post(`${API}/api/auth/login/`, { data: c })
  const { token } = await r.json()
  const res = await request.post(`${API}/api/operations/load/`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { pallet_number: 'NOPE', barcode: 'NOPE0001', product_name: 'x', quantity: 1, location: 'E4' },
  })
  expect(res.status()).toBe(403)
})

test('admin creates a user; duplicate username is rejected', async ({ page }) => {
  const name = `u${Date.now().toString(36)}`
  await login(page, 'ADMIN')
  await page.getByRole('button', { name: 'Users' }).click()
  for (const expectOk of [true, false]) {
    await page.getByLabel('Username').fill(name)
    await page.getByLabel(/^Password \(/).fill('a-long-test-password')
    await page.getByLabel('Role', { exact: true }).selectOption('auditor')
    await page.getByRole('button', { name: 'Create', exact: true }).click()
    if (expectOk) await expect(page.getByRole('status')).toContainText(`User ${name} created`)
    else await expect(page.getByRole('alert')).toContainText('already taken')
  }
  await expect(page.getByTestId(`user-${name}`)).toBeVisible()
})
