import { expect, test } from '@playwright/test'

test('mobile role choices share a full-width column and open the parent gate', async ({ page }) => {
  await page.goto('/')
  const child = page.getByRole('button', { name: 'Я ребёнок' })
  const parent = page.getByRole('button', { name: 'Я родитель' })
  for (const width of [320, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 640 })
    const column = (await page.locator('.welcome-intro').boundingBox())!
    const first = (await child.boundingBox())!
    const second = (await parent.boundingBox())!
    expect(first.width).toBeCloseTo(column.width, 0)
    expect(second.width).toBeCloseTo(column.width, 0)
    expect(second.x).toBeCloseTo(first.x, 0)
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height)
    expect(second.y + second.height).toBeLessThan(640)
  }
  await parent.click()
  await expect(page.getByRole('heading', { name: 'Родительский режим' })).toBeVisible()
})

test('all three balances and the add button fit above mobile navigation on entry', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Я ребёнок' }).click()
  await expect(page.getByTestId('balance-help')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const add = page.getByRole('button', { name: 'Добавить действие', exact: true })
  const nav = page.getByRole('navigation', { name: 'Навигация на телефоне' })
  for (const [width, height] of [
    [320, 640],
    [360, 740],
    [375, 667],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.getByRole('link', { name: 'Родителям', exact: true })).toBeVisible()
    const navTop = (await nav.boundingBox())!.y
    for (const element of [add, ...(await page.getByTestId(/^balance-/).all())]) {
      const bounds = (await element.boundingBox())!
      expect(bounds.y).toBeGreaterThanOrEqual(0)
      expect(bounds.y + bounds.height, `${width}×${height}`).toBeLessThanOrEqual(navTop)
    }
  }
  await add.click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('game is a separate navigation item on the home and tasks screens', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Я ребёнок' }).click()
  await expect(page.locator('.home-task')).toBeVisible()
  for (const [route, width] of [
    ['/app', 1440],
    ['/app/activities', 390],
  ] as const) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(route)
    await expect(page.locator('main').getByRole('link', { name: 'Игра', exact: true })).toHaveCount(
      0,
    )
    await page
      .getByRole('navigation', {
        name: width < 768 ? 'Навигация на телефоне' : 'Основная навигация',
      })
      .getByRole('link', { name: 'Игра', exact: true })
      .click()
    await expect(page).toHaveURL(/\/game\/index.html$/)
    await expect(page.locator('main')).toContainText('Парк маленьких открытий')
  }
})

for (const width of [390, 1440]) {
  test(`the game keeps the piggy-bank header and navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await page.getByRole('button', { name: 'Я ребёнок' }).click()
    await expect(page.getByRole('heading', { name: 'Мои три отсека' })).toBeVisible()

    const header = page.getByRole('banner')
    const mobile = width === 390
    const nav = page.getByRole('navigation', {
      name: mobile ? 'Навигация на телефоне' : 'Основная навигация',
    })
    const labels = [
      mobile ? 'Копилка' : 'Моя копилка',
      mobile ? 'Цель' : 'Моя цель',
      'Задания',
      'Игра',
    ]
    const settings = header.getByRole('link', { name: 'Настройки и справка' })
    const geometry = async () => {
      await expect(nav.getByRole('link')).toHaveText(labels)
      await page.evaluate(() => document.fonts.ready)
      const controls = [
        header,
        header.getByRole('link', { name: 'Коплю — Трачу — Помогаю, главная' }),
        header.getByRole('link', { name: 'Родителям' }),
        settings,
        nav,
        ...labels.map((name) => nav.getByRole('link', { name, exact: true })),
      ]
      return Promise.all(
        controls.map(async (control) => {
          await expect(control).toBeVisible()
          const { x, y, width, height } = (await control.boundingBox())!
          return [x, y, width, height].map(Math.round)
        }),
      )
    }

    const before = await geometry()
    const profile = header.getByLabel(/^Демо-профиль /)
    const initial = mobile ? null : await profile.textContent()
    await page.getByRole('button', { name: 'Закрыть сообщение о демо-пространстве' }).click()
    await nav.getByRole('link', { name: 'Игра' }).click()
    await expect(page.getByRole('heading', { name: 'Парк маленьких открытий' })).toBeVisible()
    await expect(nav.locator('a[aria-current="page"]')).toHaveText('Игра')
    expect(await geometry()).toEqual(before)
    if (initial) await expect(profile).toHaveText(initial)
    await expect(
      page.getByRole('button', { name: 'Закрыть сообщение о демо-пространстве' }),
    ).toBeHidden()
    await page.getByRole('button', { name: 'Как играть' }).click()
    const help = page.getByRole('dialog', { name: 'Как играть?' })
    await expect(help).toBeVisible()
    await help.getByRole('button', { name: 'Понятно' }).click()
    await settings.click()
    await expect(page.getByRole('heading', { name: 'Справка и настройки' })).toBeVisible()
  })
}

test('tasks and recent records fit at narrow widths and align on desktop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Я ребёнок' }).click()
  const tasks = page.getByRole('region', { name: 'Выбери задание' })
  const recent = page.getByRole('region', { name: 'Последние шаги' })
  await expect(tasks.getByRole('button')).toHaveCount(6)
  await expect(recent.locator('.transaction-item')).toHaveCount(5)
  await page.evaluate(() => document.fonts.ready)

  for (const width of [320, 360, 390, 768, 1024, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const datesFit = await recent.locator('.history-day time').evaluateAll((dates) =>
      dates.every((date) => {
        const heading = date.parentElement!
        return date.getClientRects().length === 1 && heading.scrollWidth <= heading.clientWidth
      }),
    )
    expect(datesFit).toBe(true)
    for (const control of await tasks.getByRole('button').all()) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    const taskHeading = (await tasks.getByRole('heading').boundingBox())!
    const recentHeading = (await recent
      .getByRole('heading', { name: 'Последние шаги' })
      .boundingBox())!
    if (width >= 1024) {
      expect(Math.abs(taskHeading.y - recentHeading.y)).toBeLessThan(2)
      expect(recentHeading.x).toBeGreaterThan(taskHeading.x)
    } else if (width < 768) {
      expect(recentHeading.y).toBeGreaterThan(taskHeading.y)
    }
  }
})
