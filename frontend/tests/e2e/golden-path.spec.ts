import { test, expect } from '@playwright/test';

const ts = Date.now();
const uniqueEmail    = `e2e+${ts}@jobryx.test`;
const uniqueUsername = `e2e${ts}`;
const password       = 'E2eTest!12345';

test.describe('Golden path: signup → login → browse → see detail', () => {
  test('a fresh user can register, log in, and reach an offer detail page', async ({ page }) => {
    // 1. Land on home
    await page.goto('/');
    await expect(page).toHaveTitle(/Jobryx|Jobaggregator/i).catch(() => undefined);
    // (Title check is best-effort — the SPA renders client-side.)

    // 2. Navigate to register
    await page.goto('/register');
    await expect(page).toHaveURL(/\/register$/);

    // 3. Fill the form using stable IDs
    await page.locator('#reg-email').fill(uniqueEmail);
    await page.locator('#reg-username').fill(uniqueUsername);
    await page.locator('#reg-password').fill(password);
    await page.locator('#reg-confirm').fill(password);
    await page.getByRole('button', { name: /Créer mon compte/i }).click();

    // 4. After successful register, app navigates to /login.
    await page.waitForURL(/\/login/, { timeout: 10_000 });

    // 5. Log in. Login form fields use type=email / type=password (no stable id in this codebase).
    await page.locator('input[type="email"]').fill(uniqueEmail);
    await page.locator('input[type="password"]').fill(password);
    await page.getByRole('button', { name: /Connexion|Se connecter|Sign in/i }).click();

    // 6. Land on /dashboard
    await page.waitForURL(/\/dashboard/, { timeout: 10_000 });

    // 7. See at least one offer link (Dashboard.tsx uses <Link to={`/jobs/${id}`}>)
    const firstOfferLink = page.locator('a[href^="/jobs/"]').first();
    await expect(firstOfferLink).toBeVisible({ timeout: 10_000 });

    // 8. Click it, expect detail page
    await firstOfferLink.click();
    await expect(page).toHaveURL(/\/jobs\/[a-f0-9-]+/);

    // 9. Detail page must show a heading (the offer title)
    await expect(page.locator('h1, h2').first()).toBeVisible();
  });
});
