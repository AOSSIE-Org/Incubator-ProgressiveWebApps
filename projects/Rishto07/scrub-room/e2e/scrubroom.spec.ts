import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('ScrubRoom E2E', () => {
  test('imports synthetic demo, detects secrets, sanitises preview, checks AI NER vs LLM, passes axe, and makes zero external requests', async ({ page }, testInfo) => {
    const externalRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith('http://127.0.0.1:4173') && !url.startsWith('data:') && !url.startsWith('blob:')) {
        externalRequests.push(url);
      }
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /prepare ai transcripts/i })).toBeVisible();

    const isMobile = testInfo.project.name.includes('mobile');
    await page.screenshot({ path: `screenshots/${isMobile ? 'mobile' : 'desktop'}-import.png`, fullPage: true });

    await page.getByRole('button', { name: 'Load synthetic demo' }).click();
    await page.getByRole('button', { name: 'Analyze transcript' }).click();
    await expect(page.getByTestId('review-canvas')).toBeVisible();

    if (isMobile) {
      // Confirm Undo/Redo restored on mobile editor toolbar
      await expect(page.getByRole('button', { name: 'Undo review change (mobile)' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Redo review change (mobile)' })).toBeVisible();
    }

    await page.screenshot({ path: `screenshots/${isMobile ? 'mobile' : 'desktop'}-review.png`, fullPage: false });

    // AI panel distinguishes Browser NER (non-LLM) vs Browser LLM (Qwen2.5-0.5B)
    await page.getByRole('button', { name: 'Open contextual AI review' }).click();
    await expect(page.getByRole('dialog', { name: /contextual ai privacy review/i })).toBeVisible();
    await page.getByRole('button', { name: /browser ner/i }).click();
    await expect(page.getByText(/not a generative llm/i)).toBeVisible();
    await page.getByRole('button', { name: /browser llm/i }).click();
    await expect(page.getByText(/Qwen2\.5-0\.5B-Instruct/i)).toBeVisible();
    await page.screenshot({ path: `screenshots/${isMobile ? 'mobile' : 'desktop'}-ai-panel.png`, fullPage: false });
    await page.getByRole('button', { name: 'Close AI review panel' }).click();

    await page.getByRole('button', { name: 'Sanitised', exact: true }).click();
    const previewText = await page.getByTestId('sanitized-preview').innerText();
    expect(previewText).not.toContain('sk-syntheticDemoKey0000000000000000000000');
    expect(previewText).toContain('[SECRET_001]');

    await page.getByRole('button', { name: /export/i }).click();
    await expect(page.getByRole('dialog', { name: /export sanitised archive/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /prompts\/0001-prompt\.md/i })).toBeVisible();
    if (!isMobile) {
      await page.screenshot({ path: 'screenshots/desktop-export.png', fullPage: false });
    }
    await page.getByRole('button', { name: 'Close export dialog' }).click();

    const a11yResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(a11yResults.violations).toEqual([]);
    expect(externalRequests).toEqual([]);
  });

  test('uploads synthetic screenshot, draws manual opaque mask, previews sanitised, and passes axe', async ({ page }, testInfo) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Screenshots' }).click();
    await expect(page.getByRole('heading', { name: /redact sensitive pixels/i })).toBeVisible();

    // Generate a 1x1-valid 320x180 synthetic PNG in-browser and feed via file chooser
    const pngBase64 = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 180;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('SYNTHETIC TOKEN: sk-demo000', 20, 60);
      ctx.fillText('EMAIL: dev@acme.invalid', 20, 100);
      return c.toDataURL('image/png').split(',')[1]!;
    });

    await page.locator('input[type="file"]').setInputFiles({
      name: 'synthetic-terminal.png',
      mimeType: 'image/png',
      buffer: Buffer.from(pngBase64, 'base64'),
    });

    const canvas = page.getByTestId('screenshot-canvas');
    await expect(canvas).toBeVisible();

    // Draw manual opaque mask rectangle
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + 20, box!.y + 40);
    await page.mouse.down();
    await page.mouse.move(box!.x + 260, box!.y + 75);
    await page.mouse.up();

    await expect(page.getByText('Manual mask')).toBeVisible();
    await page.getByRole('button', { name: 'Preview sanitised' }).click();

    const isMobile = testInfo.project.name.includes('mobile');
    await page.screenshot({ path: `screenshots/${isMobile ? 'mobile' : 'desktop'}-screenshots.png`, fullPage: false });

    const a11yResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(a11yResults.violations).toEqual([]);
  });

  test('neutralizes XSS payloads in imported transcript', async ({ page }) => {
    let dialogTriggered = false;
    page.on('dialog', () => {
      dialogTriggered = true;
    });

    await page.goto('/');
    await page.locator('#transcript-input').fill('### User\n<img src=x onerror="alert(1)"><script>alert(2)</script>\n\n### Assistant\nReviewed.');
    await page.getByRole('button', { name: 'Analyze transcript' }).click();

    await expect(page.getByTestId('review-canvas')).toContainText('<img src=x onerror="alert(1)">');
    expect(dialogTriggered).toBe(false);
  });

  test('serves app shell and runs redaction offline after service worker registration', async ({ page, context }) => {
    await page.goto('/');
    await page.waitForFunction(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active && navigator.serviceWorker.controller);
    }, { timeout: 10_000 });

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /prepare ai transcripts/i })).toBeVisible();
    await page.getByRole('button', { name: 'Load synthetic demo' }).click();
    await page.getByRole('button', { name: 'Analyze transcript' }).click();
    await expect(page.getByTestId('review-canvas')).toBeVisible();
    await context.setOffline(false);
  });

  test('supports manual selection alongside highlighted findings and emoji', async ({ page }) => {
    await page.goto('/');
    await page.locator('#transcript-input').fill('### User\n🔐 Email dev@acme.invalid then MANUAL_SECRET_TOKEN here.\n\n### Assistant\nDone.');
    await page.getByRole('button', { name: 'Analyze transcript' }).click();
    await expect(page.getByTestId('review-canvas')).toContainText('MANUAL_SECRET_TOKEN');

    const didSelect = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="review-canvas"]');
      if (!root) return false;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node.textContent ?? '';
        const idx = text.indexOf('MANUAL_SECRET_TOKEN');
        if (idx !== -1) {
          const range = document.createRange();
          range.setStart(node, idx);
          range.setEnd(node, idx + 'MANUAL_SECRET_TOKEN'.length);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
          root.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
          return true;
        }
      }
      return false;
    });

    expect(didSelect).toBe(true);
    await page.getByRole('button', { name: 'Sanitised', exact: true }).click();
    const previewText = await page.getByTestId('sanitized-preview').innerText();
    expect(previewText).not.toContain('MANUAL_SECRET_TOKEN');
    expect(previewText).toContain('[REDACTED_001]');
  });
});
