import assert from 'node:assert/strict'
export async function lifeBrowser({
  browser,
  mock,
  signIn,
  primary,
  screenshots,
}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
  })
  await mock(context)
  const p = await context.newPage()
  p.setDefaultTimeout(9000)
  const button = (name) => p.getByRole('button', { name, exact: true })
  await signIn(p)
  await primary(p, 'Dinero').tap()
  const form = p.getByRole('dialog')
  async function submit() {
    await form.getByRole('button', { name: 'Guardar', exact: true }).click()
    await form.waitFor({ state: 'hidden' })
    await button('Sincronizado').waitFor()
  }
  for (const name of ['Banco personal', 'Caja']) {
    await button('+ Cuenta').tap()
    await form.getByLabel('Nombre').fill(name)
    await form.getByLabel(/Saldo inicial/).fill('100')
    await submit()
    await p.locator('.life-row').filter({ hasText: name }).waitFor()
  }
  await button('+ Movimiento').tap()
  await form.getByLabel('Operación').selectOption('Transferencia')
  await form.getByLabel(/Importe/).fill('25.25')
  await submit()
  await p.getByText(/74.75/).first().waitFor()
  await p.reload()
  await button('Sincronizado').waitFor()
  await primary(p, 'Dinero').tap()
  await p.locator('.life-total h2').filter({ hasText: '200.00' }).waitFor()
  await p
    .getByText(/125.25/)
    .first()
    .waitFor()
  for (const width of [390, 1366]) {
    await p.setViewportSize({ width, height: 844 })
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
    if (screenshots)
      await p.screenshot({ path: screenshots + '/life-' + width + '.png' })
  }
  await button('Universidad').click()
  await button('+ Materia').click()
  await form.getByLabel('Nombre').fill('Sistemas')
  await form.getByLabel('Semestre').fill('4')
  await submit()
  await button('+ Evaluación').click()
  await form.getByLabel('Nombre').fill('Parcial')
  await form.getByLabel('Calificación').fill('9')
  await form.getByLabel(/Peso/).fill('50')
  await submit()
  await p.getByText(/Necesitas 8.6/).waitFor()
  await context.close()
}
