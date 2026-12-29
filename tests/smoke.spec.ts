import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Collect console errors and uncaught page errors for the lifetime of a test. */
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'document should not scroll horizontally').toBeLessThanOrEqual(1);
}

const LAB_IDS = ['scheduler', 'rollout', 'service', 'probes', 'resources', 'network-policy'];

test.describe('interactive-kubernetes smoke', () => {
  test('cover is minimal, lists all chapters, and navigates into a chapter', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    await expect(page).toHaveTitle(/Kubernetes/);
    await expect(page.getByRole('heading', { level: 1, name: 'Chapters' })).toBeVisible();
    await expect(page.locator('.site-topbar .site-brand')).toHaveText('Kubernetes');
    await expect(page.locator('.home-hero canvas.wave-field')).toHaveCount(1);
    await expect(page.locator('.home-hero canvas.wave-field')).toBeVisible();
    await expect(page.locator('.level-row')).toHaveCount(3);
    await expect(page.locator('.chapter-row')).toHaveCount(17);
    await expect(page.getByTestId('hero-continue')).toContainText(/get started/i);
    await expect(page.getByTestId('hero-continue')).toHaveAttribute(
      'href',
      '#/lesson/k8s-01-cluster/two-halves',
    );

    // No left-over loud chrome from the old design.
    await expect(page.locator('.ring-badge')).toHaveCount(0);

    await expectNoOverflow(page);
    await page.getByTestId('chapter-row-k8s-01-cluster').click();
    await expect(page.getByTestId('chapter-page')).toHaveAttribute('data-chapter-id', 'k8s-01-cluster');
    await expect(page.getByTestId('section-heading')).toHaveText('Two halves');
    await expect(page.getByTestId('player-controls')).toBeVisible();
    await expect(page.getByTestId('chapter-diagram')).toBeVisible();
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('guided chapter: step keys, play/pause, block keys, diagram, outline, and shortcuts', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-01-cluster/kubectl-asks');

    const code = page.getByTestId('code-panel');
    await expect(code).toHaveAttribute('data-lang', 'bash');
    await expect(code).toHaveAttribute('data-frame', '0');
    await expect(code.locator('.code-text').first()).toContainText('kubectl apply -f web.yaml');
    await expect(page.getByTestId('code-step-count')).toHaveText('0/3');

    // ArrowRight/ArrowLeft step the animation (main mapping).
    await page.keyboard.press('ArrowRight');
    await expect(code).toHaveAttribute('data-frame', '1');
    await expect(page.getByTestId('code-step-count')).toHaveText('1/3');
    await expect(page.locator('.code-annotation')).toContainText('One HTTPS request');
    await expect(page.locator('.code-line.is-focused').first()).toBeVisible();
    await expect(page.locator('.code-line.is-dim').first()).toBeAttached();

    await page.keyboard.press('ArrowLeft');
    await expect(code).toHaveAttribute('data-frame', '0');

    // Transport step buttons map to the same thing.
    await page.getByTestId('step-forward').click();
    await expect(code).toHaveAttribute('data-frame', '1');
    await page.getByTestId('step-back').click();
    await expect(code).toHaveAttribute('data-frame', '0');

    // Space toggles playback when focus is not on a control.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const readoutBefore = await page.getByTestId('beat-readout').textContent();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('play-toggle')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(800);
    await page.keyboard.press('Space');
    await expect(page.getByTestId('play-toggle')).toHaveAttribute('aria-pressed', 'false');
    const readoutPaused = await page.getByTestId('beat-readout').textContent();
    await page.waitForTimeout(450);
    await expect(page.getByTestId('beat-readout')).toHaveText(readoutPaused ?? '');
    expect(readoutPaused).not.toBe(readoutBefore);

    // ArrowDown/ArrowUp move blocks (sections); j/k do the same.
    await page.keyboard.press('ArrowDown');
    await expect(page.getByTestId('section-heading')).toHaveText('etcd is the memory');
    await expect(page).toHaveURL(/etcd-is-the-memory$/);
    await page.keyboard.press('ArrowUp');
    await expect(page.getByTestId('section-heading')).toHaveText('kubectl just asks');
    await page.keyboard.press('j');
    await expect(page.getByTestId('section-heading')).toHaveText('etcd is the memory');
    await page.keyboard.press('k');
    await expect(page.getByTestId('section-heading')).toHaveText('kubectl just asks');
    await page.getByTestId('next-section').click();
    await expect(page.getByTestId('section-heading')).toHaveText('etcd is the memory');

    // The active section shows a word highlight once time moves.
    await page.getByTestId('step-forward').click();
    await expect(page.locator('.tx-row.is-active .tx-word.is-active')).toHaveCount(1);
    await expect(page.locator('.tx-row.is-active .tx-word.is-upcoming').first()).toBeVisible();

    // Clicking a diagram node reveals its detail in the caption.
    await page.locator('.diagram-node[data-node="cm"]').first().click();
    await expect(page.locator('.diagram-caption-title')).toHaveText('controller-manager');
    await expect(page.locator('.diagram-caption')).toContainText('reconciliation loops');

    // Outline popover jumps straight to the checkpoint.
    await page.getByTestId('outline-toggle').click();
    await expect(page.getByTestId('outline-panel')).toBeVisible();
    await page.getByTestId('outline-item-checkpoint').click();
    await expect(page.getByTestId('section-heading')).toHaveText('Checkpoint');
    await expect(page.getByTestId('outline-panel')).toHaveCount(0);
    await expect(page.getByTestId('checkpoint')).toBeVisible();

    // Keys popover opens with ? and closes with Escape.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('?');
    await expect(page.getByTestId('keys-pop')).toBeVisible();
    await expect(page.getByTestId('keys-pop')).toContainText('previous / next block');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('keys-pop')).toHaveCount(0);

    // G / Home / g g shortcuts.
    await page.keyboard.press('G');
    await expect(page.getByTestId('section-heading')).toHaveText('Checkpoint');
    await page.keyboard.press('Home');
    await expect(page.getByTestId('section-heading')).toHaveText('Two halves');
    await page.keyboard.press('j');
    await expect(page.getByTestId('section-heading')).toHaveText('kubectl just asks');
    await page.keyboard.press('g');
    await page.keyboard.press('g');
    await expect(page.getByTestId('section-heading')).toHaveText('Two halves');

    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('YAML code renders with local highlighting, focus dimming, and morphing steps', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-02-objects/the-same-envelope');

    const code = page.getByTestId('code-panel');
    await expect(code).toHaveAttribute('data-lang', 'yaml');
    await expect(code.locator('.tok-key').filter({ hasText: 'apiVersion' })).toHaveCount(1);
    await expect(code.locator('.tok-key').filter({ hasText: 'kind' })).toHaveCount(1);
    await expect(code.locator('.code-text').first()).toContainText('apiVersion: apps/v1');
    await expect(code).toHaveAttribute('data-total-steps', '2');
    await expect(code.locator('.code-line')).toHaveCount(19);
    await expect(code.locator('.code-line.is-dim')).toHaveCount(0);

    await page.getByTestId('step-forward').click();
    await expect(code).toHaveAttribute('data-frame', '1');
    await expect(code.locator('.code-annotation')).toContainText('Type and version');
    await expect(code.locator('.code-line.is-focused')).toHaveCount(2);
    expect(await code.locator('.code-line.is-dim').count()).toBeGreaterThan(0);

    await page.getByTestId('step-forward').click();
    await expect(code).toHaveAttribute('data-frame', '2');
    await expect(code.locator('.code-annotation')).toContainText('You write spec');
    await expect(code.locator('.code-line.is-focused')).toHaveCount(5);

    await page.keyboard.press('ArrowLeft');
    await expect(code).toHaveAttribute('data-frame', '1');
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('selector demo is interactive and outline reaches the checkpoint', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-04-labels/selector-playground');

    await expect(page.getByTestId('selector-demo')).toBeVisible();
    const count = page.getByTestId('selector-match-count');
    await expect(count).toHaveText('2 of 4 match');

    await page.getByTestId('selector-app-in').click();
    await expect(count).toHaveText('3 of 4 match');

    await page.getByRole('button', { name: 'Remove label app=web from web-2' }).click();
    await expect(count).toHaveText('2 of 4 match');
    await expect(page.locator('[data-pod="web-2"]')).toHaveAttribute('data-matched', 'false');

    await page.getByLabel('Add label to web-2').selectOption('app=web');
    await expect(count).toHaveText('3 of 4 match');
    await expect(page.locator('[data-pod="web-2"]')).toHaveAttribute('data-matched', 'true');

    await page.getByTestId('outline-toggle').click();
    await  expect(page.getByTestId('outline-panel')).toBeVisible();
    await page.getByTestId('outline-item-checkpoint').click();
    await expect(page.getByTestId('section-heading')).toHaveText('Checkpoint');
    await expect(page.getByTestId('checkpoint')).toBeVisible();
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('checkpoint completes the chapter, celebrates, persists, and drives Continue', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-01-cluster/checkpoint');
    await expect(page.getByTestId('checkpoint')).toHaveAttribute('data-passed', 'false');
    await expect(page.getByTestId('check-answer')).toBeDisabled();

    await page.locator('input[type="radio"]').nth(1).check();
    await page.getByTestId('check-answer').click();
    await expect(page.getByTestId('checkpoint')).toHaveAttribute('data-passed', 'true');
    await expect(page.getByTestId('checkpoint-passed')).toContainText('chapter complete');
    await expect(page.getByTestId('chapter-complete-card')).toBeVisible();
    await expect(page.locator('.quiz-explanation')).toContainText('spec.nodeName');
    await expect(page.getByTestId('celebration')).toBeVisible();

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('study-progress-kubernetes') ?? '{}'));
    expect(stored.completed['k8s-01-cluster']).toBe(true);
    expect(stored.last.chapterId).toBe('k8s-01-cluster');

    await page.reload();
    await expect(page.getByTestId('checkpoint')).toHaveAttribute('data-passed', 'true');
    await expect(page.locator('.quiz-explanation')).toBeVisible();
    await expect(page.getByTestId('celebration')).toHaveCount(0);

    await page.goto('/');
    await expect(page.getByTestId('chapter-row-k8s-01-cluster')).toHaveAttribute('data-complete', 'true');
    await expect(page.getByTestId('hero-continue')).toContainText(/continue/i);
    await expect(page.getByTestId('hero-continue')).toHaveAttribute(
      'href',
      '#/lesson/k8s-02-objects/the-same-envelope',
    );

    await page.getByTestId('hero-continue').click();
    await expect(page.getByTestId('chapter-page')).toHaveAttribute('data-chapter-id', 'k8s-02-objects');
    await expect(page.getByTestId('section-heading')).toHaveText('The same envelope');
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('completing a section by playback marks it done and auto-advances', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-01-cluster/kubectl-asks');
    const scrubber = page.getByTestId('scrubber');
    const max = Number(await scrubber.getAttribute('max'));
    await scrubber.fill(String(max - 900));
    await page.getByTestId('play-toggle').click();
    await expect(page.getByTestId('section-heading')).toHaveText('etcd is the memory', { timeout: 6000 });
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('study-progress-kubernetes') ?? '{}'));
    expect(stored.sections['k8s-01-cluster']['kubectl-asks']).toBe(true);
    await expect(page).toHaveURL(/etcd-is-the-memory$/);
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('embedded labs work inside chapters and all six standalone labs render', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-06-deployments/lab');
    const embed = page.getByTestId('lab-embed-rollout');
    await expect(embed).toBeVisible();
    const lab = embed.locator('.lab-roll');
    const before = await lab.innerText();
    await page.getByRole('button', { name: 'Deploy v2' }).click();
    await page.getByRole('button', { name: 'Step', exact: true }).click();
    await expect(lab).not.toHaveText(before);
    await expect(lab).toContainText(/rolling|Scaled up|created/i);
    await expect(page.getByRole('link', { name: /Open full page/ })).toHaveAttribute('href', '#/labs/rollout');

    await page.goto('/#/lesson/k8s-11-scheduling/lab');
    await expect(page.getByTestId('lab-embed-scheduler')).toBeVisible();
    await page.goto('/#/lesson/k8s-11-scheduling/lab-resources');
    await expect(page.getByTestId('lab-embed-resources')).toBeVisible();

    await page.goto('/#/labs');
    await expect(page.locator('.lab-row')).toHaveCount(LAB_IDS.length);
    await expectNoOverflow(page);
    for (const id of LAB_IDS) {
      await page.goto(`/#/labs/${id}`);
      await expect(page.locator('.lab-shell').first()).toBeVisible();
      await expect(page.locator('.lab-page-title')).not.toBeEmpty();
      await expectNoOverflow(page);
    }
    expect(errors).toEqual([]);
  });

  test('reduced motion disables timers and steps manually', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#/lesson/k8s-01-cluster/kubectl-asks');

    await expect(page.getByTestId('chapter-page')).toHaveAttribute('data-reduced-motion', 'true');
    await expect(page.getByTestId('beat-readout')).toContainText('reduced motion');

    await page.getByTestId('play-toggle').click();
    const code = page.getByTestId('code-panel');
    await expect(code).toHaveAttribute('data-frame', '1');
    const readout = await page.getByTestId('beat-readout').textContent();
    await page.waitForTimeout(900);
    await expect(page.getByTestId('beat-readout')).toHaveText(readout ?? '');

    await page.getByTestId('play-toggle').click();
    await expect(code).toHaveAttribute('data-frame', '2');
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('r restarts a block and g h returns home', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-01-cluster/kubectl-asks');
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Space');
    await page.waitForTimeout(700);
    await page.keyboard.press('r');
    await expect(page.getByTestId('beat-readout')).toContainText('beat 0/3');
    await page.keyboard.press('Space');
    await page.keyboard.press('g');
    await page.keyboard.press('h');
    await expect(page.getByTestId('home')).toBeVisible();
    await expect(page).toHaveURL(/#\/$/);
    expect(errors).toEqual([]);
  });
});
