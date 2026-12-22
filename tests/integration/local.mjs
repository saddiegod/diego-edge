import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const server = await preview({ preview: { host: '127.0.0.1', port: 4188, strictPort: true } })
const root = 'http://127.0.0.1:4188/'
const tmp = await mkdtemp(join(tmpdir(), 'diego-'))
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: ['--no-sandbox'],
})
const errors = []
async function start() {
  const c = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const p = await c.newPage()
  p.setDefaultTimeout(5500)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (!r.url().startsWith(root) && r.url().startsWith('http')) errors.push(r.url())
  })
  p.on('dialog', (d) => d.accept())
  await p.goto(root)
  await p.getByText('Hoy', { exact: true }).first().waitFor()
  return p
}
const tap = (p, name) => p.getByRole('button', { name, exact: true }).tap()
async function photo(p, name) {
  for (const width of [375, 390, 1366]) {
    await p.setViewportSize({ width, height: 844 })
    await p.waitForTimeout(220)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
    if (process.env.DIEGO_SCREENSHOTS)
      await p.screenshot({ path: join(process.env.DIEGO_SCREENSHOTS, name + '-' + width + '.png') })
  }
  await p.setViewportSize({ width: 390, height: 844 })
}
try {
  const p = await start()
  const form = p.getByRole('dialog')
  const save = async () => {
    await form.locator('button.primary').last().click()
    await form.waitFor({ state: 'hidden' })
  }
  await photo(p, 'Hoy')
  await tap(p, 'Pendiente')
  await form.getByLabel('Pendiente', { exact: true }).last().fill('Revisar borrador')
  await save()
  await tap(p, 'Completar')
  await tap(p, 'Dinero')
  await photo(p, 'InicioDinero')
  for (const title of ['Banco', 'Caja']) {
    await tap(p, '+ Cuenta')
    await form.getByLabel('Nombre').fill(title)
    await form.getByLabel(/Saldo inicial/).fill('100')
    await save()
  }
  await tap(p, '+ Movimiento')
  await form.getByLabel('Operación').selectOption('Transferencia')
  await form.getByLabel(/Importe/).fill('25.25')
  await save()
  await p.getByText(/74.75/).first().waitFor()
  await photo(p, 'Dinero')
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await p.context().setOffline(true)
  await p.reload()
  await tap(p, 'Póker')
  await p.getByText('Bankroll · USD').waitFor()
  await photo(p, 'Poker')
  await p.getByText('Capital inicial').first().click()
  await form
    .getByLabel(/Capital inicial/)
    .last()
    .fill('10')
  await save()
  await tap(p, 'Movimiento')
  await form.getByLabel('Monto (USD)').fill('5')
  await save()
  await p.getByText('$15.00', { exact: true }).first().waitFor()
  await p.getByText('Torneo', { exact: false }).first().click()
  await photo(p, 'Torneo')
  await form.getByRole('button', { name: '$1.00', exact: true }).click()
  await save()
  await p.getByText('$14.00', { exact: true }).first().waitFor()
  await p.getByText('Evolución', { exact: true }).click()
  await photo(p, 'Bankroll')
  await tap(p, 'Más')
  await photo(p, 'Mas')
  for (const name of ['Universidad', 'Compras', 'Proyectos', 'Diario']) {
    await p.getByText(name).first().click()
    await photo(p, name)
    if (name === 'Diario') {
      await tap(p, '＋ Escribir')
      await form.getByLabel('Nota privada').fill('Mi texto')
      await save()
    }
    await tap(p, 'Más')
  }
  await p.getByText('Memoria').first().click()
  await p
    .locator('input[type=file]')
    .setInputFiles({
      name: 'test.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({ format: 'diego-profile-1', memory: { projects: 'Galería digital' } }),
      ),
    })
  await p.getByText('Revisa y guarda el perfil.').waitFor()
  await tap(p, 'Guardar perfil')
  await p.getByText('Perfil guardado.').waitFor()
  await photo(p, 'Memoria')
  await tap(p, 'Más')
  await p.getByText('Respaldos').first().click()
  const download = p.waitForEvent('download')
  await p.getByText('Exportar respaldo').click()
  const path = join(tmp, 'copy.json')
  await (await download).saveAs(path)
  const b = await start()
  await tap(b, 'Más')
  await b.getByText('Respaldos').first().click()
  for (let i = 0; i < 2; i++) {
    await b.locator('input[type=file]').setInputFiles(path)
    await b.getByText('Respaldo restaurado.').waitFor()
    await b.reload()
    await tap(b, 'Más')
    await b.getByText('Respaldos').first().click()
  }
  await b.locator('input[type=file]').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"format":"diego-local","data":{}}'),
  })
  await b.getByText(/dañado/).waitFor()
  await tap(b, 'Dinero')
  await b.locator('h2').filter({ hasText: '200.00' }).waitFor()
  await b
    .getByText(/125.25/)
    .first()
    .waitFor()
  await tap(b, 'Hoy')
  await b.getByText('Revisar borrador').waitFor()
  await tap(b, 'Póker')
  await b.getByText('$14.00', { exact: true }).first().waitFor()
  await tap(b, 'Hoy')
  const capture = async (phrase) => {
    await b.getByLabel('Registro rápido').fill(phrase)
    await tap(b, 'Revisar')
  }
  await capture('Terminé una exposición de Galería')
  assert.equal(await b.locator('select[name=project]').inputValue(), 'Galería digital')
  await tap(b, 'Confirmar')
  await b.getByRole('dialog').waitFor({ state: 'hidden' })
  await capture('Gasté 20 pesos en comida')
  await photo(b, 'Registro')
  await tap(b, 'Confirmar')
  await b.getByRole('dialog').waitFor({ state: 'hidden' })
  await b.reload()
  await tap(b, 'Dinero')
  await b.locator('h2').filter({ hasText: '180.00' }).waitFor()
  await b.getByText('Importar CSV').click()
  const csv = {
    name: 'test.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('fecha,cuenta,importe,concepto,categoria\n2020-01-02,Banco,-5,Metro,Viajes'),
  }
  await b.getByLabel('Estado de cuenta').setInputFiles(csv)
  await tap(b, 'Confirmar importación')
  await b.locator('h2').filter({ hasText: '175.00' }).waitFor()
  await b.getByLabel('Estado de cuenta').setInputFiles(csv)
  await b.getByText('1 posibles duplicados omitidos.').waitFor()
  await tap(b, 'Más')
  await b.getByText('Cronología').first().click()
  await tap(b, 'Semana')
  await b.getByText('Terminé una exposición de Galería').waitFor()
  await photo(b, 'Archivo')
  assert.deepEqual(errors, [])
  console.log(
    'Local · offline · transferencias · agenda · diario · póker · restauración doble · JSON dañado · 375/390/1366 OK',
  )
} finally {
  console.log(errors)
  await browser.close()
  await server.close()
  await rm(tmp, { recursive: true })
}
