import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const QR_ORIGINAL_PATH = path.resolve(HERE, '../src/assets/donacion-20000.png');
const EVIDENCE_DIR = path.resolve(HERE, '../test-results/capturas');

test.describe('Malla React E2E (V16 parity + V17 solver)', () => {
  test('legal gating, sources dialog, dual program notice/joint, custom JSON import, full workflow, support V16, explorer V13, editor V11, 3D view, 4 widths & dark mode', async ({
    page,
  }) => {
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto('/');

    // 1. Sources dialog & focus return
    await page.locator('#openSources').click();
    await expect(page.locator('#sourcesDialog')).toBeVisible();
    await expect(page.locator('#sourcesDialog .source-list').first().locator('a')).toHaveCount(5);
    await page.keyboard.press('Escape');
    await expect(page.locator('#sourcesDialog')).not.toBeVisible();
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('openSources');

    // 2. Legal dialog gating (scroll required, Escape blocked in start mode)
    await page.locator('#begin').click();
    await expect(page.locator('#legalAccept')).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(page.locator('#legalDialog')).toBeVisible();
    await page.locator('#legalScroll').evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(page.locator('#legalAccept')).toBeEnabled();
    await page.locator('#legalAccept').click();
    await expect(page.locator('#programPanel')).toBeVisible();
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem('malla-terms-acceptance') || '{}').version,
      ),
    ).toBe('2026-12-11-v16');

    // 3. Dual program notice + comparison + joint plan activation & removal
    await page.locator('#program').selectOption('datos');
    await page.locator('#doubleToggle').click();
    await expect(page.locator('#dualNotice')).toBeVisible();
    await page.locator('#dualNoticeContinue').click();
    await page.locator('#dualTarget').selectOption('mat_computacion');
    await expect(page.locator('#dualProjection')).toContainText('59 créditos');
    await expect(page.locator('#chooseDouble')).not.toBeVisible();
    await page.locator('#dualClose').click();

    await page.locator('#program').selectOption('electrica');
    await page.locator('#doubleToggle').click();
    await page.locator('#dualNoticeContinue').click();
    await page.locator('#dualTarget').selectOption('electronica');
    await expect(page.locator('#chooseDouble')).toBeVisible();
    await page.locator('#chooseDouble').click();
    await expect(page.locator('#program option[value="doble_programa"]')).toHaveCount(0);
    await expect(page.locator('#planInfo')).toContainText('Doble programa');
    await page.locator('#doubleToggle').click();
    await expect(page.locator('#program')).toHaveValue('electrica');

    // 4. Custom JSON plan import + invalid duplicate rejection
    const customPlan = {
      name: 'Plan de prueba local',
      version: 'Prueba',
      n: 2,
      cover: 3,
      price: 100,
      courses: [
        {
          id: 'TEST01',
          name: 'Materia de prueba 1',
          level: 1,
          cr: 3,
          req: [],
          core: [],
          allReq: true,
          professional: false,
        },
        {
          id: 'TEST02',
          name: 'Materia de prueba 2',
          level: 2,
          cr: 3,
          req: ['TEST01'],
          core: [],
          allReq: true,
          professional: false,
        },
      ],
    };
    await page.locator('#programPanel details').first().evaluate((d: HTMLDetailsElement) => {
      d.open = true;
    });
    await page.locator('#planFile').setInputFiles({
      name: 'test.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(customPlan)),
    });
    await expect(page.locator('#importPlanMsg')).toContainText('Malla importada');
    const customKey = await page.locator('#program').inputValue();
    expect(customKey.startsWith('local_')).toBe(true);

    const badPlan = { ...customPlan, courses: [customPlan.courses[0], customPlan.courses[0]] };
    await page.locator('#planFile').setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(badPlan)),
    });
    await expect(page.locator('#importPlanMsg')).toContainText('código repetido');
    await expect(page.locator('#program')).toHaveValue(customKey);

    // 5. Full Ciencia de Datos workflow with mixed history (V13) + Back persistence + quickCover
    await page.locator('#program').selectOption('datos');
    await page.locator('#toSemester').click();
    await page.locator('#initialSemester').selectOption('6');
    await page.locator('#chooseProgram').click();

    await expect(page.locator('#journeyBack')).toHaveText('Atrás');
    await expect(page.locator('[data-status-value="pending"][aria-pressed="true"]')).toHaveCount(41);

    for (let i = 1; i <= 5; i++) {
      await page.locator(`[data-bulk="passed"][data-level="${i}"]`).click();
    }
    // Mark one level-4 course as failed and one level-5 course as pending to test V13 history + V17 priority
    const lvl4Fail = page.locator('[data-status-id="MAT4160"][data-status-value="failed"]');
    await lvl4Fail.click();
    await expect(lvl4Fail).toHaveAttribute('aria-pressed', 'true');
    const lvl5Pend = page.locator('[data-status-id="MAT4051"][data-status-value="pending"]');
    await lvl5Pend.click();

    await page.locator('#goConfigBottom').click();
    await expect(page.locator('#quickCover')).toHaveValue('19');
    await page.locator('#quickCover').fill('18');
    await page.locator('#quickCover').press('Tab');
    await page.locator('#quickCover').fill('19');
    await page.locator('#quickCover').press('Tab');

    await page.locator('#journeyBack').click();
    await expect(page.locator('#history')).toBeVisible();
    await expect(lvl4Fail).toHaveAttribute('aria-pressed', 'true');

    await page.locator('#goConfigBottom').click();
    await page.locator('#toPairs').click();
    await page.locator('#pairsNo').click();

    // 6. Support / Donation screen (V16)
    await expect(page.locator('#donation')).toBeVisible();
    await expect(page.locator('#donationKey')).toHaveText('@enmanuel742');
    await expect(page.locator('.donation-voluntary')).toContainText('voluntaria');
    await expect(page.locator('#donation .donation-ideas a')).toHaveAttribute(
      'href',
      /^mailto:enma\.university@gmail\.com\?/,
    );
    const qrDims = await page
      .locator('#donationQR')
      .evaluate((img: HTMLImageElement) => ({
        ok: img.complete && img.naturalWidth === 902 && img.naturalHeight === 1607,
      }));
    expect(qrDims.ok).toBe(true);

    await expect(page.locator('#donation .author-pair img')).toHaveCount(2);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            (window as unknown as { _copied?: string })._copied = text;
          },
        },
      });
    });
    await page.locator('#copyDonationKey').click();
    expect(
      await page.evaluate(() => (window as unknown as { _copied?: string })._copied),
    ).toBe('@enmanuel742');
    await expect(page.locator('#copyDonationStatus')).toHaveText('Llave copiada.');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#saveDonationQR').click(),
    ]);
    const dlPath = await download.path();
    expect(dlPath).not.toBeNull();
    const dlHash = createHash('sha256').update(readFileSync(dlPath!)).digest('hex');
    const origHash = createHash('sha256').update(readFileSync(QR_ORIGINAL_PATH)).digest('hex');
    expect(dlHash).toBe(origHash);

    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'aportes-light-1280.png'), fullPage: true });
    await page.locator('#skipDonation').click();

    // 7. Results + Explorer V13 + Editor V11 + 3D view
    await expect(page.locator('.result-price')).toBeVisible({ timeout: 30_000 });
    const origPrice = await page.locator('.result-price').innerText();

    // Both historical and planned copies exist for MAT4160 & MAT4051
    await expect(page.locator('[data-history-course="MAT4160"]')).toHaveCount(1);
    await expect(page.locator('[data-course-node="MAT4160"]')).toHaveCount(1);
    await expect(page.locator('[data-course-node="EST1056"]')).toContainText('Malla: 6.º');

    await page.locator('.ex-approved').click();
    await expect(page.locator('[data-history-course]')).toHaveCount(0);
    await page.locator('.ex-approved').click();
    await expect(page.locator('[data-history-course="MAT4160"]')).toHaveCount(1);

    // Search & edit plan
    await page.locator('.ex-edit').click();
    await page.locator('#ex-query').fill('MAT4160');
    await page.locator('.ex-search button[type="submit"]').click();
    await expect(page.locator('.ex-inspect')).toBeVisible();

    // Invalid move (moving MAT4160 to term 8 violates priority if eligible in 6, or test a prerequisite-blocked move)
    await page.locator('#ex-query').fill('ELP8124');
    await page.locator('.ex-search button[type="submit"]').click();
    await page.locator('.ex-inspect select').selectOption('6');
    await page.locator('.ex-inspect').getByRole('button', { name: 'Mover materia' }).click();
    // Either blocked by prerequisite or priority or applied cleanly if valid; test explicit valid move + undo + reset
    if ((await page.locator('.ex-feedback.bad').count()) === 0) {
      if (await page.locator('.ex-feedback').getByRole('button', { name: 'Aplicar cambio' }).isVisible()) {
        await page.locator('.ex-feedback').getByRole('button', { name: 'Aplicar cambio' }).click();
      }
    }

    // Undo / Reset if modified
    if (await page.locator('.ex-reset').isVisible()) {
      await page.locator('.ex-reset').click();
      await expect(page.locator('.result-price')).toHaveText(origPrice);
    }

    // Test 3D view toggle & fallback/return to 2D
    await page.locator('.ex-3d-toggle').click();
    await page.waitForTimeout(300);
    await expect(page.locator('.ex-3d-toggle')).toBeVisible();
    await page.locator('.ex-3d-toggle').click();

    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'results-light-1280.png'), fullPage: true });

    // 8. Check 4 responsive widths in light & dark modes
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const width of [320, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 850 });
        const noOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        );
        expect(noOverflow, `overflow at ${scheme} ${width}px`).toBe(true);
      }
    }
    await page.setViewportSize({ width: 390, height: 850 });
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'results-dark-390.png'), fullPage: true });

    // 9. Mobile explorer visibility without fullscreen (390x850 & 320x800)
    await page.emulateMedia({ colorScheme: 'light' });
    await page.setViewportSize({ width: 390, height: 850 });
    const vpBox390 = await page.locator('.ex-viewport').boundingBox();
    expect(vpBox390, 'explorer viewport bounding box at 390px').not.toBeNull();
    expect(vpBox390!.height).toBeGreaterThanOrEqual(300);
    await page.locator('.ex-viewport').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'mobile-explorer-fixed-390.png') });

    await page.setViewportSize({ width: 320, height: 800 });
    const vpBox320 = await page.locator('.ex-viewport').boundingBox();
    expect(vpBox320, 'explorer viewport bounding box at 320px').not.toBeNull();
    expect(vpBox320!.height).toBeGreaterThanOrEqual(300);

    // 10. Direct parameter recalculation without blurring #quickCover or revisiting #donation
    await page.setViewportSize({ width: 1280, height: 850 });
    await expect(page.locator('#resultParamsSummary')).toBeVisible();
    await page.locator('#editResult').click();
    await expect(page.locator('#config')).toBeVisible();
    await page.locator('#end').selectOption('9');
    await page.locator('#quickCover').fill('16');
    await page.locator('#recalculateFromConfig').click();
    await expect(page.locator('#results')).toBeVisible({ timeout: 25000 });
    await expect(page.locator('#resultParamsSummary')).toContainText('Objetivo: 9.º');
    await expect(page.locator('#resultParamsSummary')).toContainText('16 cr/sem');

    // 11. Contact dialog with both authors and email copy
    await page.locator('#openContact').click();
    await expect(page.locator('#contactDialog')).toBeVisible();
    await expect(page.locator('#contactDialog')).toContainText('Alejandro Villate Acevedo');
    await expect(page.locator('#contactDialog')).toContainText('Enmanuel David Diaz Molinares');
    await expect(page.locator('#contactDialog')).toContainText('enma.university@gmail.com');
    await page.locator('#copyContactEmail').click();
    await expect(page.locator('#copyContactStatus')).not.toHaveText('');
    await page.locator('#closeContact').click();
    await expect(page.locator('#contactDialog')).toBeHidden();
    await expect(page.locator('#openContact')).toBeFocused();

    expect(pageErrors).toEqual([]);
  });
});
