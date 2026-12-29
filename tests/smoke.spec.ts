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
  test('cover lists all chapters, navigates into a chapter, and fits the viewport', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    await expect(page).toHaveTitle(/Kubernetes/);
    await expect(page.getByRole('heading', { level: 1, name: 'Kubernetes' })).toBeVisible();
    await expect(page.locator('canvas.wave-field')).toHaveCount(1);
    await expect(page.locator('.chapter-row')).toHaveCount(17);
    await expect(page.getByTestId('hero-continue')).toBeVisible();
    await expectNoOverflow(page);

    // Level filter hides other levels but keeps the chapter list reachable.
    await page.getByRole('button', { name: 'L1 Foundations' }).click();
    await expect(page.locator('.chapter-row')).toHaveCount(5);
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect(page.locator('.chapter-row')).toHaveCount(17);

    await page.getByTestId('chapter-row-k8s-01-cluster').click();
    await expect(page.getByTestId('chapter-page')).toHaveAttribute('data-chapter-id', 'k8s-01-cluster');
    await expect(page.locator('.right-head h2')).toHaveText('Control plane and worker nodes');
    await expect(page.getByTestId('play-toggle')).toBeVisible();
    await expect(page.getByTestId('player-controls')).toBeVisible();
    await expect(page.getByTestId('chapter-diagram')).toBeVisible();
    await expect(page.locator('.tx-section.is-active [data-active-word="true"]')).toHaveCount(0);
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('guided chapter: play/pause, manual animation steps, section navigation, and diagram nodes', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-01-cluster/kubectl-apply-hits-the-api-server');

    const code = page.getByTestId('code-panel');
    await expect(code).toHaveAttribute('data-lang', 'bash');
    await expect(code).toHaveAttribute('data-frame', '0');
    await expect(code.locator('.code-text').first()).toContainText('kubectl apply -f deployment.yaml --v=6');
    await expect(page.getByTestId('code-step-count')).toHaveText('step 0/4');

    // Keyboard step forward/back.
    await page.keyboard.press('ArrowRight');
    await expect(code).toHaveAttribute('data-frame', '1');
    await expect(page.getByTestId('code-step-count')).toHaveText('step 1/4');
    await expect(page.locator('.code-annotation')).toContainText('Authentication answers who');
    await expect(page.locator('.code-line.is-focused').first()).toBeVisible();
    await expect(page.locator('.code-line.is-dim').first()).toBeVisible();

    await page.keyboard.press('ArrowLeft');
    await expect(code).toHaveAttribute('data-frame', '0');

    // On-panel step buttons.
    await page.getByTestId('step-forward').click();
    await expect(code).toHaveAttribute('data-frame', '1');
    await page.getByTestId('step-back').click();
    await expect(code).toHaveAttribute('data-frame', '0');

    // Space toggles playback when focus is not inside a control.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const beatBefore = await page.getByTestId('beat-readout').textContent();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('play-toggle')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(900);
    await page.keyboard.press('Space');
    await expect(page.getByTestId('play-toggle')).toHaveAttribute('aria-pressed', 'false');
    const beatPaused = await page.getByTestId('beat-readout').textContent();
    await page.waitForTimeout(500);
    await expect(page.getByTestId('beat-readout')).toHaveText(beatPaused);
    expect(beatPaused).not.toBe(beatBefore);

    // Up/down change block (section); left/right stay inside the current block.
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.right-head h2')).toHaveText('etcd persists the desired state');
    await expect(page).toHaveURL(/etcd-persists-the-desired-state$/);
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('.right-head h2')).toHaveText('kubectl apply hits the API server');

    // Section navigation with j / k, buttons, and active word highlighting.
    await page.keyboard.press('j');
    await expect(page.locator('.right-head h2')).toHaveText('etcd persists the desired state');
    await expect(page).toHaveURL(/etcd-persists-the-desired-state$/);
    await page.keyboard.press('k');
    await expect(page.locator('.right-head h2')).toHaveText('kubectl apply hits the API server');
    await page.getByTestId('next-section').click();
    await expect(page.locator('.right-head h2')).toHaveText('etcd persists the desired state');
    await expect(page.locator('.tx-section.is-active .tx-word.is-active')).toHaveCount(0);
    await page.getByTestId('step-forward').click();
    await expect(page.locator('.tx-section.is-active .tx-word.is-active')).toHaveCount(1);
    await page.getByTestId('step-forward').click();
    await expect(page.locator('.tx-section.is-active .tx-word.is-past').first()).toBeVisible();

    // Clicking a diagram node reveals its detail in the caption.
    const node = page.locator('.diagram-node[data-node="cm"]').first();
    await node.click();
    await expect(page.locator('.diagram-caption-title')).toHaveText('controller-manager');
    await expect(page.locator('.diagram-caption')).toContainText('reconciliation loops');

    // Keyboard home/last shortcuts.
    await page.keyboard.press('G');
    await expect(page.locator('.right-head h2')).toHaveText('Check your mental model');
    await page.keyboard.press('Home');
    await expect(page.locator('.right-head h2')).toHaveText('Control plane and worker nodes');
    await page.keyboard.press('g');
    await page.keyboard.press('g');
    await expect(page.locator('.right-head h2')).toHaveText('Control plane and worker nodes');

    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('YAML rendering, syntax highlighting, and reveal/focus steps work', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-02-objects/anatomy-of-an-api-object');

    const code = page.getByTestId('code-panel');
    await expect(code).toHaveAttribute('data-lang', 'yaml');
    const keys = code.locator('.tok-key');
    await expect(keys.filter({ hasText: 'apiVersion' })).toHaveCount(1);
    await expect(keys.filter({ hasText: 'kind' })).toHaveCount(1);
    await expect(code.locator('.code-text').first()).toContainText('apiVersion: apps/v1');

    const totalSteps = Number(await code.getAttribute('data-total-steps'));
    expect(totalSteps).toBeGreaterThan(0);
    const before = await code.locator('.code-line').count();
    await page.getByTestId('step-forward').click();
    await expect(code).toHaveAttribute('data-frame', '1');
    const after = await code.locator('.code-line').count();
    expect(after).toBeGreaterThan(before);
    await expect(code.locator('.code-annotation')).not.toBeEmpty();

    // Advance to the last frame; full manifest is visible.
    for (let i = 1; i < totalSteps; i += 1) {
      await page.getByTestId('step-forward').click();
    }
    await expect(code).toHaveAttribute('data-frame', String(totalSteps));
    await expect(code.locator('.code-text').last()).toContainText('status is written by the controller');
    await expect(code.locator('.code-line')).toHaveCount(19);
    await expect(code.locator('.code-line.is-focused').first()).toBeVisible();
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('embedded selector demo is interactive and outline navigation reaches the checkpoint', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-04-labels/selectors-equality-and-set-based');

    const demo = page.getByTestId('selector-demo');
    await expect(demo).toBeVisible();
    const count = page.getByTestId('selector-match-count');
    await expect(count).toHaveText('2 of 4 pods match');

    await page.getByTestId('selector-app-in').click();
    await expect(count).toHaveText('3 of 4 pods match');

    await page.getByRole('button', { name: 'Remove label app=web from web-2' }).click();
    await expect(count).toHaveText('2 of 4 pods match');
    await expect(page.locator('[data-pod="web-2"]')).toHaveAttribute('data-matched', 'false');

    await page.getByLabel('Add label to web-2').selectOption('app=web');
    await expect(count).toHaveText('3 of 4 pods match');
    await expect(page.locator('[data-pod="web-2"]')).toHaveAttribute('data-matched', 'true');

    // Outline navigation jumps straight to the checkpoint section.
    await page.getByTestId('outline-toggle').click();
    await expect(page.getByTestId('outline-panel')).toBeVisible();
    await page.getByTestId('outline-item-checkpoint').click();
    await expect(page.locator('.right-head h2')).toHaveText('Check your mental model');
    await expect(page.getByTestId('checkpoint')).toBeVisible();
    await expect(page.getByTestId('outline-panel')).toHaveCount(0);
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('checkpoint completes the chapter, persists across reload, and drives Continue', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-01-cluster/checkpoint');
    await expect(page.getByTestId('checkpoint')).toHaveAttribute('data-passed', 'false');
    await expect(page.getByTestId('check-answer')).toBeDisabled();

    // Answer B (index 1) is correct; checking reveals the explanation.
    await page.locator('input[type="radio"]').nth(1).check();
    await page.getByTestId('check-answer').click();
    await expect(page.getByTestId('checkpoint')).toHaveAttribute('data-passed', 'true');
    await expect(page.getByTestId('checkpoint-passed')).toContainText('chapter marked complete');
    await expect(page.getByTestId('chapter-complete-card')).toBeVisible();
    await expect(page.locator('.quiz-explanation')).toContainText('spec.nodeName');
    await expect(page.locator('.chapter-topbar .chip-done')).toHaveText('completed ✓');

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('study-progress-kubernetes') ?? '{}'));
    expect(stored.completed['k8s-01-cluster']).toBe(true);
    expect(stored.last.chapterId).toBe('k8s-01-cluster');

    await page.reload();
    await expect(page.getByTestId('checkpoint')).toHaveAttribute('data-passed', 'true');
    await expect(page.locator('.quiz-explanation')).toBeVisible();

    await page.goto('/');
    await expect(page.getByTestId('chapter-row-k8s-01-cluster')).toHaveAttribute('data-complete', 'true');
    await expect(page.getByTestId('hero-continue')).toContainText('Continue');
    await expect(page.locator('[data-testid="chapter-row-k8s-01-cluster"] .row-done')).toBeVisible();
    await expect(page.locator('.section-head-meta')).toContainText('1/17 chapters complete');

    await page.getByTestId('hero-continue').click();
    await expect(page.getByTestId('chapter-page')).toHaveAttribute('data-chapter-id', 'k8s-02-objects');
    await expect(page.locator('.right-head h2')).toHaveText('Anatomy of an API object');
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('scrubbing to the end completes a section and autoplay advances to the next', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-01-cluster/kubectl-apply-hits-the-api-server');
    const scrubber = page.getByTestId('scrubber');
    const max = Number(await scrubber.getAttribute('max'));
    await scrubber.fill(String(max - 900));
    await page.getByTestId('play-toggle').click();
    await expect(page.locator('.right-head h2')).toHaveText('etcd persists the desired state', { timeout: 5000 });
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('study-progress-kubernetes') ?? '{}'));
    expect(stored.sections['k8s-01-cluster']['kubectl-apply-hits-the-api-server']).toBe(true);
    await expect(page).toHaveURL(/etcd-persists-the-desired-state$/);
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

    // Resources chapter embeds a second lab section alongside the scheduler.
    await page.goto('/#/lesson/k8s-11-scheduling/lab-resources');
    await expect(page.getByTestId('lab-embed-resources')).toBeVisible();
    await page.goto('/#/lesson/k8s-11-scheduling/lab');
    await expect(page.getByTestId('lab-embed-scheduler')).toBeVisible();

    await page.goto('/#/labs');
    await expect(page.locator('.lab-card')).toHaveCount(LAB_IDS.length);
    await expectNoOverflow(page);
    for (const id of LAB_IDS) {
      await page.goto(`/#/labs/${id}`);
      await expect(page.locator('.lab-shell').first()).toBeVisible();
      await expect(page.locator('.page-title')).not.toBeEmpty();
      await expectNoOverflow(page);
    }
    expect(errors).toEqual([]);
  });

  test('reduced motion disables timers and steps manually', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#/lesson/k8s-01-cluster/kubectl-apply-hits-the-api-server');

    await expect(page.getByTestId('chapter-page')).toHaveAttribute('data-reduced-motion', 'true');
    await expect(page.getByTestId('play-toggle')).toContainText('Step');
    await expect(page.getByTestId('beat-readout')).toContainText('reduced motion');

    await page.getByTestId('play-toggle').click();
    const code = page.getByTestId('code-panel');
    await expect(code).toHaveAttribute('data-frame', '1');
    const readout = await page.getByTestId('beat-readout').textContent();
    await page.waitForTimeout(900);
    await expect(page.getByTestId('beat-readout')).toHaveText(readout);

    await page.getByTestId('play-toggle').click();
    await expect(code).toHaveAttribute('data-frame', '2');
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('keyboard shortcuts go home with g h and restart resets the section', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/lesson/k8s-01-cluster/kubectl-apply-hits-the-api-server');
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Space');
    await page.waitForTimeout(600);
    await page.keyboard.press('r');
    await expect(page.getByTestId('beat-readout')).toContainText(/0:0[01]/);
    await page.keyboard.press(' ');
    await page.keyboard.press('g');
    await page.keyboard.press('h');
    await expect(page.getByTestId('hero')).toBeVisible();
    await expect(page).toHaveURL(/#\/$/);
    expect(errors).toEqual([]);
  });
});
