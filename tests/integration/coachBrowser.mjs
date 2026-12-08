import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
export async function coachBrowser({ browser, mock, signIn, count, screenshots }) {
  const a = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
  })
  const b = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' })
  const btn = (p, name) => p.getByRole('button', { name, exact: true })
  async function photo(p, name) {
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (screenshots) {
      await mkdir(screenshots, { recursive: true })
      await p.screenshot({ path: join(screenshots, name + '.png'), animations: 'disabled' })
    }
  }
  try {
    await mock(a)
    await mock(b)
    const p = await a.newPage(),
      d = await b.newPage()
    p.setDefaultTimeout(10000)
    d.setDefaultTimeout(10000)
    await signIn(p)
    await btn(p, 'Entrenar').tap()
    await p.getByLabel('Experiencia').selectOption({ label: 'Estoy empezando' })
    await p.getByLabel(/¿Tienes una lesión/).selectOption('review')
    await btn(p, 'Guardar evaluación privada').click()
    await p.getByText(/Consulta con un profesional/).waitFor()
    assert.equal(await btn(p, 'Iniciar entrenamiento').count(), 0)
    await btn(p, 'Sincronizado').waitFor()
    await btn(p, 'Revisar evaluación y equipo').click()
    await p.getByLabel(/¿Tienes una lesión/).selectOption('clear')
    await p.getByLabel('Silla estable sin ruedas').check()
    await btn(p, 'Guardar evaluación privada').click()
    await p.getByLabel('¿Cómo te sientes hoy?').selectOption('bien')
    await btn(p, 'Iniciar entrenamiento').tap()
    await btn(p, 'Siguiente fase').tap()
    await p.getByRole('heading', { name: 'Levantarse de una silla' }).waitFor()
    await photo(p, 'Diego-0.9-Coach-390')
    await btn(p, 'Pausar').click()
    await btn(p, 'Reanudar').waitFor()
    await p.reload()
    await btn(p, 'Reanudar').tap()
    await p.getByLabel('Repeticiones realizadas (opcional)').fill('4')
    await btn(p, 'Siguiente fase').tap()
    while (await btn(p, 'Siguiente fase').count()) {
      await btn(p, 'Siguiente fase').tap()
      await p.waitForTimeout(80)
    }
    await btn(p, 'Finalizar sesión').tap()
    await p.getByLabel('Minutos realizados').fill('7')
    await p.getByLabel(/Esfuerzo percibido/).fill('4')
    await p.getByLabel('¿Cómo terminaste?').selectOption('bien')
    await btn(p, 'Guardar en la agenda').tap()
    await p.getByRole('heading', { name: 'Evolución física' }).waitFor()
    await btn(p, 'Sincronizado').waitFor()
    assert.equal(await count('activity'), 1)
    await p.getByLabel('Peso en kg').fill('68.5')
    await btn(p, 'Guardar peso').click()
    await p.getByText('68.5 kg', { exact: true }).first().waitFor()
    await btn(p, 'Alimentación').click()
    await p.getByLabel('¿Qué comiste o bebiste?').fill('Sopa de verduras de prueba')
    await btn(p, 'Guardar registro').click()
    await p.getByText(/Desayuno · Sopa/).waitFor()
    await btn(p, 'Añadir al plan').click()
    await p.getByText(/Tortillas · Frijoles/).waitFor()
    await signIn(d)
    await btn(d, 'Entrenar').click()
    await d.getByLabel('¿Cómo te sientes hoy?').selectOption('bien')
    await photo(d, 'Diego-0.9-Coach-1366')
    await btn(d, 'Evolución').click()
    await d.getByText('68.5 kg', { exact: true }).first().waitFor()
    await d.getByRole('cell', { name: '4', exact: true }).first().waitFor()
    await btn(d, 'Focus y Recovery').click()
    await btn(d, 'Iniciar temporizador').click()
    await d.getByRole('heading', { name: 'Descanso sin pantalla' }).waitFor()
    await d.clock.install()
    await d.clock.fastForward(301000)
    await d.locator('.coach-clock').getByText('0:00').waitFor()
    await btn(d, 'Terminar antes').click()
    await d.getByLabel('Minutos realizados').fill('5')
    await btn(d, 'Guardar en la agenda').click()
    await d.getByText('Sesión registrada en la agenda.').waitFor()
    assert.equal(await count('tournament'), 0)
    assert.equal(await count('transaction'), 0)
  } finally {
    await a.close()
    await b.close()
  }
}
