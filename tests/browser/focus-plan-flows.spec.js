const { test, expect } = require('@playwright/test');

const plan = {
  version: 1,
  id: 'plan-test',
  title: 'Formação anual em leitura, tecnologia e prática deliberada',
  maxActive: 2,
  lanes: [
    { id: 'study', label: 'Formação técnica', limit: 1 },
    { id: 'reading', label: 'Leituras do semestre', limit: 1 }
  ],
  items: [
    { key: 'study-track', domain: 'study', lane: 'study', title: 'Uma certificação com título longo para ocupar várias linhas', startDate: '2027-01-01', dueDate: '2027-02-22', expiresOn: '2027-03-01', exam: true, targetHours: 60, note: 'Rever conceitos.\n\nRegistrar um exemplo.' },
    { key: 'book', domain: 'reading', lane: 'reading', title: 'Leitura do plano com título longo para a largura do celular', startDate: '2027-01-01', dueDate: '2027-04-01' }
  ]
};

async function open(page) {
  await page.route(/^https?:\/(?!\/127\.0\.0\.1)/, route => route.abort());
  await page.goto('/?view=fronts');
  await expect(page.getByRole('button', { name: 'Importar plano JSON' })).toBeVisible();
  await page.evaluate(async () => {
    state.data.reading = [{ id: 'old-book', title: 'Biblioteca anterior', status: 'active', currentPages: 45, totalPages: 100 }];
    state.data.study = [{ id: 'old-study', title: 'Estudo anterior', status: 'active' }];
    state.data.goal = [{ id: 'old-goal', title: 'Meta anterior', status: 'planned' }];
    state.data.notes = [{ id: 'old-note', title: 'Nota da biblioteca', domain: 'reading', linkedItemId: 'old-book', content: 'Minha nota.' }];
    await CompassoStorage.save('compasso.app.v1', state.data);
    renderAll();
  });
}

async function choose(page, content = JSON.stringify(plan)) {
  const file = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Importar plano JSON|Atualizar plano/ }).click();
  await (await file).setFiles({ name: 'plano.json', mimeType: 'application/json', buffer: Buffer.from(content) });
}

async function apply(page) {
  await page.getByRole('button', { name: 'Aplicar plano' }).click();
  await expect(page.getByRole('dialog', { name: 'Revisar plano de foco' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Atualizar plano' })).toBeFocused();
}

async function openDomain(page, title) {
  await page.getByRole('button', { name: 'Frentes', exact: true }).click();
  await page.locator('#frontsView .ia-card').filter({ hasText: title }).click();
}

test('importação em Frentes preserva leituras, permite histórico e grava sem duplicar', async ({ page }) => {
  await open(page);
  await choose(page);
  await expect(page.locator('[data-focus-preview-counts]')).toContainText('2 novos');
  await apply(page);

  await page.getByText('Ver trilhas (2)').click();
  await expect(page.locator('.focus-plan-lane')).toHaveCount(2);

  await openDomain(page, 'Leituras & Mangás');
  const oldBook = page.locator('[data-item-id="old-book"]');
  await expect(oldBook).toHaveAttribute('data-status', 'active');
  await expect(oldBook).toContainText('45 de 100 páginas');
  await oldBook.getByRole('button', { name: 'Focar' }).click();
  await page.getByRole('button', { name: 'Deep Work' }).click();
  await expect(page.locator('#deepDialog')).toBeVisible();
  await page.keyboard.press('Escape');

  await openDomain(page, 'Estudos');
  const oldStudy = page.locator('[data-item-id="old-study"]');
  await expect(oldStudy).toHaveCount(0);
  const history = page.getByRole('button', { name: 'Incluir histórico' });
  await history.click();
  await expect(history).toHaveAttribute('aria-pressed', 'true');
  await expect(oldStudy).toHaveAttribute('data-status', 'paused');
  const planStudy = page.locator('[data-item-id="focus-plan-test-study-track"]');
  await planStudy.getByText('Orientações do plano').click();
  await expect(planStudy.getByText('Registrar um exemplo.', { exact: false })).toBeVisible();
  await expect(planStudy).toContainText('22/02/2027');

  await openDomain(page, 'Metas');
  await expect(page.locator('[data-item-id="old-goal"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Frentes', exact: true }).click();
  await choose(page);
  await expect(page.locator('[data-focus-preview-counts]')).toContainText('0 novos · 2 vinculados');
  await apply(page);

  await page.reload();
  await expect(page.getByRole('heading', { name: plan.title })).toBeVisible();
  const saved = await page.evaluate(() => {
    const data = JSON.parse(CompassoStorage.getSerialized('compasso.app.v1'));
    return {
      plans: ['reading', 'study', 'goal'].flatMap(domain => data[domain]).filter(item => item.focusPlanItem).length,
      note: data.notes.find(item => item.id === 'old-note')?.content,
      oldBook: data.reading.find(item => item.id === 'old-book')?.currentPages
    };
  });
  expect(saved).toEqual({ plans: 2, note: 'Minha nota.', oldBook: 45 });
});

test('cancelar ou falhar ao gravar mantém o estado anterior e permite tentar de novo', async ({ page }) => {
  await open(page);
  await choose(page, '{');
  await expect(page.locator('#toast')).toContainText('Plano não importado');
  await choose(page);
  const dialog = page.getByRole('dialog', { name: 'Revisar plano de foco' });
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Importar plano JSON' })).toBeFocused();

  await page.evaluate(() => {
    const storage = window.CompassoStorage;
    window.CompassoStorage = { ...storage, replace: () => {
      window.CompassoStorage = storage;
      return Promise.resolve(false);
    } };
  });
  await choose(page);
  await dialog.getByRole('button', { name: 'Aplicar plano' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Não foi possível salvar. Seus dados atuais foram preservados.');
  expect(await page.evaluate(() => ({
    plan: state.data.focusPlan ?? null,
    active: state.data.study[0].status
  }))).toEqual({ plan: null, active: 'active' });
  await apply(page);
});

test('trilhas, diálogos e cartões cabem de 320 a 1280 px', async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await choose(page);
  const box = await page.locator('#focusPlanImportDialog').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(321);
  await apply(page);
  await page.getByText('Ver trilhas (2)').click();

  for (const width of [320, 360, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const route of ['fronts', 'reading', 'study']) {
      await page.evaluate(route => CompassoInformationArchitecture.open(route), route);
      const layout = await page.evaluate(() => {
        const viewport = document.documentElement.clientWidth;
        const out = [...document.querySelectorAll('.view.active :is(.focus-plan-lane, .item-metric-row, .focus-plan-item, .ux-card-actions, .ux-btn)')]
          .filter(element => {
            const bounds = element.getBoundingClientRect();
            return bounds.width > 0 && (bounds.left < -1 || bounds.right > viewport + 1);
          })
          .map(element => element.className);
        return { viewport, scroll: document.documentElement.scrollWidth, out };
      });
      expect(layout, `${route} a ${width}px`).toEqual({ viewport: width, scroll: width, out: [] });
    }
  }
});

test('os botões e o menu cabem nos cartões após busca e filtros', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.clock.setFixedTime(new Date('2026-12-28T15:00:00Z'));
  await open(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await choose(page);
  await apply(page);
  await openDomain(page, 'Leituras & Mangás');

  const book = page.locator('[data-item-id="focus-plan-test-book"]');
  const search = page.locator('#readingSearch');
  const more = book.getByRole('button', { name: 'Mais opções' });
  for (const width of [320, 360, 765, 768, 1280, 1536]) {
    await page.setViewportSize({ width, height: 860 });
    await search.fill('Leitura do plano');
    await expect(book).toBeVisible();
    await expect(book.getByRole('button', { name: 'Focar' })).toBeVisible();
    await expect(book.getByRole('button', { name: 'Caderno' })).toBeVisible();
    await expect(more).toBeVisible();
    await page.locator('#readingView [data-filter="planned"]').click();
    await expect(more).toBeVisible();
    await page.getByRole('button', { name: 'Físicos', exact: true }).click();
    await expect(more).toBeVisible();

    const clipped = await book.evaluate(card => {
      const bounds = card.getBoundingClientRect();
      return [...card.querySelectorAll('.card-actions > button')].filter(button => {
        const rect = button.getBoundingClientRect();
        const textClipped = button.clientWidth + 1 < button.scrollWidth;
        return rect.left < bounds.left || rect.right > bounds.right || textClipped;
      }).map(button => button.textContent);
    });
    expect(clipped, `ações a ${width}px`).toEqual([]);

    await more.focus();
    await page.keyboard.press('Enter');
    const menu = book.getByRole('menu');
    await expect(menu.getByRole('menuitem', { name: 'Ativar no plano' })).toBeVisible();
    const menuBox = await menu.boundingBox();
    expect(menuBox.x).toBeGreaterThanOrEqual(0);
    expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(width + 1);
    expect(menuBox.y + menuBox.height).toBeGreaterThan(0);
    const history = menu.getByRole('menuitem', { name: 'Histórico' });
    await expect(history).toBeFocused();
    await expect.poll(() => history.evaluate(button => {
      const rect = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    })).toBe(true);
    await page.keyboard.press('Escape');
    await expect(more).toBeFocused();
    await expect(more).toHaveAttribute('aria-expanded', 'false');

    await page.locator('#readingView [data-filter="all"]').click();
    await page.getByRole('button', { name: 'Todos os formatos', exact: true }).click();
    await search.clear();
  }
  await more.click();
  await book.getByRole('menuitem', { name: 'Histórico' }).click();
  await expect(page.locator('#sessionHistoryDialog')).toBeVisible();
  await page.locator('[data-session-close="sessionHistoryDialog"]').first().click();

  await openDomain(page, 'Estudos');
  await page.locator('#studySearch').fill('certificação');
  await expect(page.locator('#studyGrid').getByRole('button', { name: 'Mais opções' })).toBeVisible();
  await openDomain(page, 'Metas');
  await page.getByRole('button', { name: 'Incluir histórico' }).click();
  await page.locator('#goalSearch').fill('Meta anterior');
  await expect(page.locator('#goalGrid').getByRole('button', { name: 'Mais opções' })).toBeVisible();
});
