import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { setTimeout } from 'node:timers/promises'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4185, strictPort: true } })
const base = 'http://127.0.0.1:4185'
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    args: ['--no-sandbox'],
  })
} catch (error) {
  await server.close()
  throw error
}
const owner = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const legacy = [
  { user_id: owner, id: 1786485600000, type: 'cash', amount: '1.00', date: '11 ago', archived: false, note: 'fixture cash' },
  { user_id: owner, id: 1786485600001, type: 'sports', amount: 500, date: '11 ago', archived: true, note: 'fixture sports' },
  { user_id: owner, id: 1786485600002, type: 'leak', amount: 0, date: '11 ago', archived: false, note: 'fixture review' },
]
const user = { id: owner, aud: 'authenticated', role: 'authenticated', email: 'fixture@example.test',
  app_metadata: {}, user_metadata: { base_capital: { poker: 50 }, accent: '#b3adff' } }
const token = 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ sub: owner, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url') + '.sig'
const records = new Map()
const histories = []
const errors = []
let failSave = false
async function mock(context) {
  await context.route('https://api.frankfurter.dev/**', (route) => route.fulfill({ json: { date: '2026-12-02', rates: { MXN: 20 } } }))
  await context.route('https://*.supabase.co/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/auth/v1/token') return route.fulfill({ json: { access_token: token, refresh_token: 'local-test-refresh',
      token_type: 'bearer', expires_in: 3600, user } })
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 })
    if (url.pathname === '/rest/v1/rpc/diego_save_record') {
      if (failSave) return route.fulfill({ status: 503, json: { message: 'Test failure' } })
      const input = route.request().postDataJSON()
      const old = records.get(input.p_id)
      if (old?.mutation_id === input.p_mutation) return route.fulfill({ json: old })
      if ((old?.revision ?? 0) !== input.p_revision) return route.fulfill({ json: null })
      const row = { user_id: owner, kind: input.p_kind, payload: input.p_payload, id: input.p_id,
        revision: input.p_revision + 1, mutation_id: input.p_mutation, updated_at: new Date().toISOString() }
      records.set(row.id, row)
      if (['settings', 'session', 'tournament', 'transaction'].includes(row.kind)) histories.push(row)
      return route.fulfill({ json: row })
    }
    const tables = {
      '/rest/v1/sessions': legacy, '/rest/v1/daily_habits': [{ id: 'journal', note: 'fixture note' }],
      '/rest/v1/diego_records': [...records.values()], '/rest/v1/diego_ledger_history': histories,
    }
    if (url.pathname in tables) return route.fulfill({ json: tables[url.pathname] })
    throw new Error('Unexpected request to ' + url.pathname)
  })
}
async function signIn(page) {
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(base)
  await page.getByLabel('Correo electrónico').fill(user.email)
  await page.getByLabel('Contraseña').fill('fixture-password')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await page.getByRole('button', { name: 'Sincronizado' }).waitFor()
}
const nav = (page, label) => page.getByRole('navigation').getByRole('button', { name: label, exact: true })
const form = (page) => page.getByRole('dialog')
const save = (page) => form(page).getByRole('button', { name: 'Guardar', exact: true }).click()
const synced = (page) => page.getByRole('button', { name: 'Sincronizado' }).waitFor()
try {
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
  await mock(phone)
  const page = await phone.newPage()
  await signIn(page)
  await page.getByText('$51.00', { exact: false }).first().waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)

  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await form(page).getByRole('button', { name: 'Registrar depósito' }).click()
  await form(page).getByLabel('Monto (USD)').fill('10.25')
  await save(page)
  await page.getByText('$61.25', { exact: false }).first().waitFor()
  await synced(page)

  await nav(page, 'Sesiones').click()
  await page.getByRole('button', { name: 'Registrar torneo', exact: true }).click()
  await form(page).getByLabel('Nombre').fill('Mini Heater')
  await form(page).getByLabel('Buy-in por entrada con comisión (USD)').fill('2.50')
  await form(page).getByLabel('Reentradas').fill('1')
  await save(page)
  await page.getByText('$5.00 expuestos').waitFor()
  await page.getByRole('button', { name: /Mini Heater/ }).click()
  await form(page).getByLabel('Resultado registrado').check()
  await form(page).getByLabel('Premio ordinario (USD)').fill('7.50')
  await form(page).getByLabel('Bounties (USD)').fill('1')
  await save(page)
  await page.getByText('70.0%').waitFor()
  assert.equal([...records.values()].filter((row) => row.kind === 'tournament').length, 1)

  await page.getByRole('button', { name: 'Iniciar', exact: true }).click()
  await page.getByRole('button', { name: 'Pausar' }).click()
  await page.getByRole('button', { name: 'Reanudar' }).click()
  await page.getByRole('button', { name: 'Finalizar y registrar' }).click()
  await save(page)
  await form(page).waitFor({ state: 'hidden' })
  await page.getByText(/0 min · 0 torneos/).waitFor()
  await synced(page)
  assert.equal([...records.values()].filter((row) => row.kind === 'session').length, 1)

  await phone.setOffline(true)
  await nav(page, 'Mental').click()
  await page.getByRole('button', { name: 'Añadir nota' }).click()
  await form(page).getByLabel('Nota privada').fill('Registro offline')
  await save(page)
  await page.getByRole('button', { name: /1 pendiente/ }).waitFor()
  assert.equal([...records.values()].filter((row) => row.kind === 'journal').length, 0)
  await phone.setOffline(false)
  await page.getByText('Registro offline', { exact: true }).waitFor()

  await page.getByRole('button', { name: 'Añadir actividad' }).click()
  await form(page).getByLabel('Nombre').fill('Clase de sistemas')
  await form(page).getByLabel('Categoría').selectOption('university')
  await form(page).getByLabel('Minutos planificados').fill('90')
  await form(page).getByLabel('Repetir cada semana').check()
  await save(page)
  await page.getByText('Clase de sistemas').waitFor()
  await page.getByRole('button', { name: 'Registrar tiempo' }).click()
  await form(page).getByLabel('Minutos realizados').fill('80')
  await save(page)
  await page.getByText('Realizado · 1 h 20 min').waitFor()

  await nav(page, 'Laboratorio').click()
  await page.getByLabel('Vincular una grabación local').setInputFiles(fileURLToPath(new URL('./sample.webm', import.meta.url)))
  await page.waitForFunction(() => document.querySelector('video')?.readyState > 0)
  await page.getByRole('button', { name: 'Registrar mano en este punto' }).click()
  await form(page).getByLabel('Carta 1').selectOption('As')
  await form(page).getByLabel('Carta 2').selectOption('As')
  await save(page)
  await page.getByRole('alert').getByText('Una carta solo puede aparecer una vez.').waitFor()
  await form(page).getByLabel('Carta 2').selectOption('Kh')
  await save(page)
  await page.getByRole('button', { name: /Ir a 0.0 s/ }).click()
  await page.getByLabel('Bote actual, incluida la apuesta rival').fill('120')
  await page.getByLabel('Coste adicional de pagar').fill('40')
  await page.getByText('Equity de equilibrio · 25.00%').waitFor()

  const desktop = await browser.newContext({ viewport: { width: 1366, height: 900 } })
  await mock(desktop)
  const second = await desktop.newPage()
  await signIn(second)
  await second.getByText('$64.75', { exact: false }).first().waitFor()
  await second.evaluate(() => navigator.serviceWorker.ready)
  await second.waitForFunction(() => navigator.serviceWorker.controller != null)
  const manifest = await (await second.request.get(base + '/manifest.webmanifest')).json()
  assert.equal(manifest.name, 'Diego')
  assert.equal(manifest.display, 'standalone')
  for (const icon of manifest.icons) assert.equal((await second.request.get(base + icon.src)).headers()['content-type'], 'image/png')
  await desktop.setOffline(true)
  await second.reload()
  await second.getByText('$64.75', { exact: false }).first().waitFor()
  await desktop.setOffline(false)

  await page.getByRole('button', { name: 'Configuración', exact: true }).last().click()
  const csv = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar historial CSV' }).click()
  const csvDownload = await csv
  assert.match(await readFile(await csvDownload.path(), 'utf8'), /fixture sports/)
  const json = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar respaldo JSON' }).click()
  const jsonDownload = await json
  const backup = JSON.parse(await readFile(await jsonDownload.path(), 'utf8'))
  assert.equal(backup.legacySessions.length, 3)
  assert.equal(backup.legacyDailyHabits[0].note, 'fixture note')
  assert.ok(backup.financialHistory.length >= 3)

  failSave = true
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await form(page).getByRole('button', { name: 'Registrar retiro' }).click()
  await form(page).getByLabel('Monto (USD)').fill('2')
  await save(page)
  await page.getByText('Pendiente de confirmar', { exact: true }).waitFor()
  await setTimeout(500)
  assert.equal([...records.values()].filter((row) => row.kind === 'transaction').length, 1)
  failSave = false
  await page.getByRole('button', { name: 'Sincronizar ahora' }).click()
  await page.getByText('Sin cambios pendientes.').waitFor()
  assert.equal([...records.values()].filter((row) => row.kind === 'transaction').length, 2)
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await page.getByRole('heading', { name: 'Acceso privado' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Chromium: acceso, móvil 390, edición, cronómetro, conflicto de cartas, reproducción, sincronización simulada, offline, 503, exportaciones y PWA pasan.')
} finally {
  await browser.close()
  await server.close()
}
