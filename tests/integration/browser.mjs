import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { setTimeout } from 'node:timers/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { asUser, createTestDatabase, owner, saveRecord } from './testDatabase.mjs'

const outDir = await mkdtemp(join(tmpdir(), 'diego-build-'))
const config = { build: { outDir, emptyOutDir: true } }
process.env.VITE_SUPABASE_URL = 'https://fixture-diego.supabase.co'
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_fixture_only'
await build(config)

const server = await preview({ ...config, preview: { host: '127.0.0.1', port: 4185, strictPort: true } })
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
const user = { id: owner, aud: 'authenticated', role: 'authenticated', email: 'fixture@example.test',
  app_metadata: {}, user_metadata: { base_capital: { poker: 50 }, accent: '#b3adff' } }
const token = 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ sub: owner, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url') + '.sig'
const db = await createTestDatabase()
const errors = []
const screenshots = process.env.DIEGO_SCREENSHOTS
let failSave = false
let rejectAmount = null
const tables = {
  '/rest/v1/sessions': ['sessions', 'id'],
  '/rest/v1/daily_habits': ['daily_habits', 'id'],
  '/rest/v1/diego_records': ['diego_records', 'id'],
  '/rest/v1/diego_ledger_history': ['diego_ledger_history', 'record_id, revision'],
}
const count = async (kind) => (await db.query('select count(*)::int as n from public.diego_records where kind = $1', [kind])).rows[0].n

async function mock(context) {
  await context.route('https://api.frankfurter.dev/**', (route) => route.fulfill({ json: { date: '2026-12-02', rates: { MXN: 20 } } }))
  await context.route('https://fixture-diego.supabase.co/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/auth/v1/token') {
      const input = route.request().postDataJSON()
      if (input.email !== user.email || input.password !== 'fixture-password') {
        return route.fulfill({ status: 400, json: { code: 'invalid_credentials', message: 'Invalid login credentials' } })
      }
      return route.fulfill({ json: { access_token: token, refresh_token: 'local-test-refresh',
        token_type: 'bearer', expires_in: 3600, user } })
    }
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 })
    assert.equal(route.request().headers().authorization, 'Bearer ' + token)
    if (url.pathname === '/rest/v1/rpc/diego_save_record') {
      if (failSave) return route.fulfill({ status: 503, json: { message: 'Test failure' } })
      const input = route.request().postDataJSON()
      if (input.p_payload.amount === rejectAmount) return route.fulfill({ status: 400, json: { message: 'Rejected fixture' } })
      try {
        const row = await asUser(db, owner, (tx) => saveRecord(tx, input))
        return route.fulfill({ json: row })
      } catch (error) {
        return route.fulfill({ status: 400, json: { code: error.code, message: 'Invalid test record' } })
      }
    }
    if (url.pathname in tables) {
      const [table, order] = tables[url.pathname]
      const limit = Number(url.searchParams.get('limit') ?? 250)
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const { rows } = await asUser(db, owner, (tx) => tx.query(
        'select * from public.' + table + ' order by ' + order + ' limit $1 offset $2', [limit, offset]))
      return route.fulfill({ json: rows })
    }
    throw new Error('Unexpected request to ' + url.pathname)
  })
}

async function inspect(page, layout) {
  const widths = await page.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth])
  assert.equal(widths[0], widths[1], 'Sin desbordamiento horizontal en ' + layout)
  if (screenshots) {
    await mkdir(screenshots, { recursive: true })
    await page.screenshot({ path: join(screenshots, layout + '.png'), fullPage: true })
  }
}

async function signIn(page) {
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(base)
  await page.getByLabel('Correo electrónico').fill(user.email)
  await page.getByLabel('Contraseña').fill('contraseña-incorrecta')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await page.getByRole('alert').getByText('Revisa el correo y la contraseña de tu cuenta.').waitFor()
  await page.getByLabel('Contraseña').fill('fixture-password')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await page.getByRole('button', { name: 'Sincronizado' }).waitFor()
}
const nav = (page, label) => page.getByRole('navigation', { name: 'Secciones principales' }).getByRole('button', { name: label, exact: true })
const form = (page) => page.getByRole('dialog')
const save = (page) => form(page).getByRole('button', { name: 'Guardar', exact: true }).click()
const synced = (page) => page.getByRole('button', { name: 'Sincronizado' }).waitFor()
try {
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
  await mock(phone)
  const page = await phone.newPage()
  await signIn(page)
  page.setDefaultTimeout(12000)
  await page.getByText('$51.00', { exact: false }).first().waitFor()
  await inspect(page, 'mobile-home')
  await page.getByRole('button', { name: '7 días', exact: true }).click()
  await page.getByText('Ganancia neta · 7 días').waitFor()
  await page.getByRole('button', { name: 'Todo', exact: true }).click()
  await page.getByText('Ganancia neta · Todo').waitFor()

  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await inspect(page, 'mobile-quick')
  await form(page).getByRole('button', { name: 'Registrar depósito' }).click()
  await inspect(page, 'mobile-deposit')
  await form(page).getByLabel('Monto (USD)').fill('10.25')
  await save(page)
  await page.getByText('$61.25', { exact: false }).first().waitFor()
  await synced(page)

  await page.getByRole('button', { name: /Ver detalle/ }).click()
  await inspect(page, 'mobile-bankroll')
  await nav(page, 'Sesiones').click()
  await inspect(page, 'mobile-sessions')
  await nav(page, 'Inicio').click()
  await page.getByRole('button', { name: 'Nuevo torneo', exact: true }).click()
  await inspect(page, 'mobile-tournament')
  assert.equal(await form(page).getByLabel('Plataforma', { exact: true }).isVisible(), false)
  assert.equal(await form(page).getByLabel('Nombre', { exact: true }).isVisible(), false)
  await form(page).getByRole('button', { name: '$2.50', exact: true }).click()
  await form(page).getByRole('button', { name: 'Cerrar', exact: true }).click()
  await page.getByRole('button', { name: 'Retomar borrador' }).click()
  assert.equal(await form(page).getByRole('button', { name: '$2.50', exact: true }).getAttribute('aria-pressed'), 'true')
  await save(page)
  await synced(page)
  await nav(page, 'Sesiones').click()
  await page.getByRole('button', { name: 'Completar resultado', exact: true }).click()
  await form(page).getByRole('button', { name: 'Añadir reentradas' }).click()
  await form(page).getByLabel('Mesa final').selectOption('true')
  await form(page).getByLabel('Premio ordinario (USD)').fill('7.50')
  await form(page).getByLabel('Bounties (USD)').fill('1')
  await save(page)
  await page.getByRole('button', { name: 'Estadísticas', exact: true }).click()
  await page.getByText('70.0%').waitFor()
  await page.getByText('Calendario de resultados', { exact: true }).click()
  await page.getByLabel('Mes', { exact: true }).fill('2026-12')
  await page.getByText(/Resultado del mes filtrado/).waitFor()
  assert.equal(await count('tournament'), 1)

  await nav(page, 'Inicio').click()
  await page.getByRole('button', { name: 'Iniciar sesión de juego', exact: true }).click()
  await page.getByRole('button', { name: 'Pausar' }).click()
  await page.getByRole('button', { name: 'Reanudar' }).click()
  await page.getByRole('button', { name: 'Finalizar y registrar' }).click()
  await save(page)
  await form(page).waitFor({ state: 'hidden' })
  await page.getByText(/0 min · 0 torneos/).waitFor()
  await synced(page)
  assert.equal(await count('session'), 1)
  await page.getByRole('button', { name: 'Evaluar sesión', exact: true }).click()
  await form(page).getByLabel('Tilt (1–5)', { exact: true }).fill('2')
  await form(page).getByLabel('Respeto de límites').selectOption('yes')
  await save(page)
  await page.getByRole('button', { name: 'Ver evaluación', exact: true }).waitFor()

  await phone.setOffline(true)
  await nav(page, 'Mental').click()
  await inspect(page, 'mobile-mental')
  await page.getByRole('button', { name: 'Añadir nota' }).click()
  await form(page).getByLabel('Nota privada').fill('Registro offline')
  await save(page)
  await page.getByRole('button', { name: /1 pendiente/ }).waitFor()
  assert.equal(await count('journal'), 0)
  await phone.setOffline(false)
  await page.getByText('Registro offline', { exact: true }).waitFor()

  await page.getByRole('button', { name: 'Añadir actividad', exact: true }).click()
  await form(page).getByLabel('Nombre').fill('Clase de sistemas')
  await form(page).getByLabel('Categoría', { exact: true }).selectOption('university')
  await form(page).getByLabel('Minutos planificados').fill('90')
  await form(page).getByLabel('Repetición').selectOption('weekly')
  await form(page).getByLabel('Hora de inicio (opcional)').fill('09:00')
  await save(page)
  await page.getByText('Clase de sistemas').waitFor()
  await page.getByRole('button', { name: 'Registrar tiempo' }).click()
  await form(page).getByLabel('Minutos realizados').fill('80')
  await save(page)
  await page.getByText('Realizado · 1 h 20 min').waitFor()
  await page.getByRole('button', { name: 'Vista diaria', exact: true }).click()
  await page.getByText('09:00 · Universidad · 1 h 30 min').waitFor()
  await page.getByRole('button', { name: 'Mes', exact: true }).click()
  await page.getByText('Disciplina', { exact: true }).waitFor()

  await nav(page, 'Laboratorio').click()
  await page.getByLabel('Vincular una grabación local').waitFor()
  await inspect(page, 'mobile-lab')
  await page.getByLabel('Vincular una grabación local').setInputFiles(fileURLToPath(new URL('./sample.webm', import.meta.url)))
  await page.waitForFunction(() => document.querySelector('video')?.readyState > 0)
  await page.getByRole('button', { name: 'Registrar mano en este punto' }).click()
  await form(page).getByLabel('Selector gráfico: Carta 1').click()
  await form(page).getByRole('button', { name: 'A♠', exact: true }).click()
  assert.equal(await form(page).getByLabel('Carta 1', { exact: true }).inputValue(), 'As')
  await form(page).getByLabel('Carta 2', { exact: true }).selectOption('As')
  await save(page)
  await page.getByRole('alert').getByText('Una carta solo puede aparecer una vez.').waitFor()
  await form(page).getByLabel('Carta 2', { exact: true }).selectOption('Kh')
  await save(page)
  await page.getByRole('button', { name: /Ir a 0.0 s/ }).click()
  await page.getByRole('button', { name: 'Calculadoras', exact: true }).click()
  await page.getByLabel('Bote actual, incluida la apuesta rival').fill('120')
  await page.getByLabel('Coste adicional de pagar').fill('40')
  await page.getByText('Equity de equilibrio · 25.00%').waitFor()
  await page.getByRole('button', { name: 'Equity', exact: true }).click()
  await page.getByLabel('Tus dos cartas', { exact: true }).fill('As Ad')
  await page.getByLabel('Tablero (opcional)', { exact: true }).fill('2s 5c 7d 9h Jc')
  await page.getByLabel('Combinaciones rivales · una por línea').fill('Js Jh @ 3\nKs Kh @ 1')
  await page.getByRole('button', { name: 'Calcular', exact: true }).click()
  await page.getByText(/Equity 25.00%/).waitFor()
  await page.getByRole('button', { name: 'Replay', exact: true }).click()
  await page.getByRole('button', { name: 'Pantalla completa', exact: true }).click()
  await page.getByRole('button', { name: 'Salir de pantalla completa' }).click()
  const builder = page.getByRole('region', { name: 'Constructor de Hold’em' })
  await builder.getByLabel('Ciega pequeña').fill('5')
  await builder.getByLabel('Ciega grande').fill('10')
  await builder.getByLabel('Stack BTN/SB', { exact: true }).fill('100')
  await builder.getByLabel('Stack BB', { exact: true }).fill('100')
  await builder.getByRole('button', { name: 'Ciegas grandes', exact: true }).click()
  assert.equal(await builder.getByLabel('Stack BTN/SB', { exact: true }).inputValue(), '10')
  await builder.getByRole('button', { name: 'Deshacer', exact: true }).click()
  assert.equal(await builder.getByLabel('Stack BTN/SB', { exact: true }).inputValue(), '100')
  await builder.getByRole('button', { name: 'Rehacer', exact: true }).click()
  await builder.getByRole('button', { name: 'Fold', exact: true }).click()
  await page.getByRole('button', { name: 'Mesa', exact: true }).click()
  assert.equal(await page.getByLabel('Vincular una grabación local').isVisible(), false)
  await page.reload()
  await nav(page, 'Laboratorio').click()
  await builder.getByLabel('Stack BTN/SB', { exact: true }).waitFor({ state: 'attached' })
  assert.equal(await builder.getByLabel('Stack BTN/SB', { exact: true }).inputValue(), '10')
  await page.getByRole('button', { name: 'Guardar reconstrucción', exact: true }).click()
  await form(page).getByLabel('Motivo de revisión').fill('Revisar defensa heads-up')
  await save(page)
  await page.getByRole('button', { name: 'Biblioteca', exact: true }).click()
  await page.getByText(/Revisar defensa heads-up/).waitFor()
  assert.equal(await count('hand'), 2)
  await page.getByRole('button', { name: 'Practicar esta mano' }).click()
  await page.getByRole('heading', { name: 'Ejercicio con tu mano' }).waitFor()
  await page.getByRole('button', { name: 'Cerrar ejercicio' }).click()
  await page.getByRole('button', { name: 'Academia', exact: true }).click()
  await page.getByRole('button', { name: /Pot odds ·|Pot odds Inicial/ }).click()
  await page.getByRole('button', { name: 'Marcar favorita', exact: true }).click()
  await page.getByRole('button', { name: 'Quitar de favoritas', exact: true }).waitFor()
  await page.getByLabel('Tu respuesta').fill('25')
  await page.getByRole('button', { name: 'Comprobar', exact: true }).click()
  await page.getByText('Correcto.', { exact: true }).waitFor()

  const desktop = await browser.newContext({ viewport: { width: 1366, height: 900 } })
  await mock(desktop)
  const second = await desktop.newPage()
  await signIn(second)
  await second.getByText('$64.75', { exact: false }).first().waitFor()
  await second.evaluate(() => navigator.serviceWorker.ready)
  await second.waitForFunction(() => navigator.serviceWorker.controller != null)
  const cdp = await desktop.newCDPSession(second)
  assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors, [])
  await cdp.detach()
  const manifest = await (await second.request.get(base + '/manifest.webmanifest')).json()
  assert.equal(manifest.name, 'diego.')
  assert.equal(manifest.display, 'standalone')
  for (const icon of manifest.icons) assert.equal((await second.request.get(base + icon.src)).headers()['content-type'], 'image/png')
  await desktop.setOffline(true)
  await second.reload()
  await second.getByText('$64.75', { exact: false }).first().waitFor()
  await desktop.setOffline(false)

  for (const [label, key] of [['Sesiones', 'sessions'], ['Laboratorio', 'lab'], ['Mental', 'mental'], ['Inicio', 'home']]) {
    await nav(second, label).click()
    if (key === 'lab') await second.getByLabel('Vincular una grabación local').waitFor()
    await inspect(second, 'desktop-' + key)
  }
  await second.getByRole('button', { name: /Ver detalle/ }).click()
  await inspect(second, 'desktop-bankroll')
  await second.getByRole('button', { name: 'Configuración', exact: true }).first().click()
  await inspect(second, 'desktop-settings')
  await page.getByRole('button', { name: 'Configuración', exact: true }).last().click()
  await inspect(page, 'mobile-settings')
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
  assert.equal(await count('transaction'), 1)
  failSave = false
  await page.getByRole('button', { name: 'Sincronizar ahora' }).click()
  await page.getByText('Sin cambios pendientes.').waitFor()
  assert.equal(await count('transaction'), 2)
  await second.getByRole('button', { name: 'Sincronizar ahora' }).click()
  await synced(second)
  await nav(second, 'Inicio').click()
  await second.getByText('$62.75', { exact: false }).first().waitFor()
  await page.reload()
  await page.getByText('$62.75', { exact: false }).first().waitFor()
  rejectAmount = 123
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await form(page).getByRole('button', { name: 'Registrar depósito' }).click()
  await form(page).getByLabel('Monto (USD)').fill('1.23')
  await save(page)
  await page.getByRole('button', { name: /1 pendiente/ }).waitFor()
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await form(page).getByRole('button', { name: 'Registrar depósito' }).click()
  await form(page).getByLabel('Monto (USD)').fill('2.25')
  await save(page)
  await page.getByText('$65.00', { exact: false }).first().waitFor()
  await page.getByRole('button', { name: 'Configuración', exact: true }).last().click()
  await page.getByText(/La base rechazó este registro/).waitFor()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Quitar cambio local' }).click()
  await page.getByText('Sin cambios pendientes.').waitFor()
  await page.getByRole('button', { name: 'Editar preferencias', exact: true }).click()
  await form(page).getByText('Registro y calendario', { exact: true }).click()
  await form(page).getByLabel('Buy-ins frecuentes (USD, separados por comas)').fill('1, .25, .75')
  await form(page).getByLabel('Plataforma predeterminada').fill('GGPoker')
  await save(page)
  await synced(page)
  await nav(page, 'Sesiones').click()
  await page.getByRole('button', { name: 'Torneos', exact: true }).click()
  await page.getByText('Filtros y plantillas', { exact: true }).click()
  await page.getByRole('button', { name: 'Nueva plantilla' }).click()
  const prices = form(page).getByRole('group', { name: 'Buy-in por entrada (USD)' })
  assert.deepEqual((await prices.getByRole('button').allTextContents()).slice(0, 3), ['$1.00', '$0.25', '$0.75'])
  await prices.getByRole('button', { name: '$1.00', exact: true }).click()
  await form(page).getByLabel('Nombre', { exact: true }).fill('Mi favorito')
  await form(page).getByLabel('Favorita', { exact: true }).check()
  await save(page)
  await synced(page)
  await nav(page, 'Inicio').click()
  await page.getByRole('button', { name: 'Nuevo torneo', exact: true }).click()
  await form(page).getByRole('button', { name: /Mi favorito ·/ }).click()
  await save(page)
  await synced(page)
  await page.getByRole('button', { name: 'Nuevo torneo', exact: true }).click()
  await form(page).getByRole('button', { name: 'Otro importe' }).click()
  await form(page).getByLabel('Buy-in por entrada con comisión (USD)').fill('1.75')
  await form(page).getByRole('button', { name: 'Bounty Hunters', exact: true }).click()
  await save(page)
  await synced(page)
  await nav(page, 'Sesiones').click()
  await page.getByRole('button', { name: /Pendientes · 2/ }).click()
  await page.getByRole('button', { name: /Mi favorito/ }).click()
  await form(page).getByLabel('Bounties (USD)').fill('0.50')
  await form(page).getByLabel('Premio ordinario (USD)').fill('2')
  await form(page).getByRole('button', { name: 'Sin cobro' }).click()
  assert.equal(await form(page).getByLabel('Bounties (USD)').inputValue(), '0.50')
  await form(page).getByRole('button', { name: 'Guardar y abrir siguiente', exact: true }).click()
  await form(page).getByText('Bounty Hunters · Hold’em · $1.75', { exact: true }).waitFor()
  await form(page).getByLabel('Bounties (USD)').fill('0.75')
  await form(page).getByRole('button', { name: 'Guardar como pendiente', exact: true }).click()
  await form(page).waitFor({ state: 'hidden' })
  await synced(page)
  await page.getByRole('button', { name: 'Pendientes · 1', exact: true }).waitFor()
  await page.getByRole('button', { name: /Bounty Hunters · Hold’em ·.*Pendiente/ }).click()
  assert.equal(await form(page).getByLabel('Bounties (USD)').inputValue(), '0.75')
  assert.equal(await form(page).getByLabel('Premio ordinario (USD)').inputValue(), '')
  await form(page).getByRole('button', { name: 'Cancelar', exact: true }).click()
  await page.getByRole('button', { name: 'Buscar', exact: true }).click()
  await form(page).getByLabel('Buscar registros o lecciones').fill('ICM')
  await form(page).getByRole('button', { name: 'ICM Lección' }).click()
  await page.getByRole('heading', { name: 'ICM', exact: true }).waitFor()
  await db.query("insert into public.sessions (user_id, id, type, amount, date, archived) values ($1, 123, 'cash', 1, 'sin fecha', false)", [owner])
  await page.reload()
  await page.getByText('Historial parcial', { exact: false }).waitFor()
  await page.getByRole('button', { name: /Ver detalle/ }).click()
  await page.getByText('Historial parcial', { exact: false }).waitFor()
  const graph = page.getByRole('img', { name: 'Evolución del bankroll' })
  assert.ok((await graph.boundingBox()).width > 250)
  assert.match(await graph.locator('path').getAttribute('d'), /^M 10 [\d.]+ H [\d.]+ V /)
  await page.getByRole('button', { name: 'Beneficio acumulado', exact: true }).click()
  await page.getByRole('img', { name: 'Beneficio acumulado de juego' }).tap()
  await page.getByLabel('Saldo real (USD)').fill('66')
  await page.getByText('Saldo real − saldo en Diego', { exact: false }).waitFor()
  await inspect(page, 'mobile-bankroll-partial')
  await page.getByRole('button', { name: 'Configuración', exact: true }).last().click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await page.getByRole('heading', { name: 'Acceso privado' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Chromium: pantallas móvil/escritorio, acceso, flujos, persistencia en PostgreSQL local, sincronización entre perfiles, offline, 503, exportaciones y PWA pasan.')
} finally {
  await browser.close()
  await server.close()
  await db.close()
  await rm(outDir, { recursive: true, force: true })
}
