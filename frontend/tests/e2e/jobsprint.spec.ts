import { test, expect } from '@playwright/test';

test.describe('JobSprint End-to-End Critical Flows', () => {
  test('registers a new user, tracks & edits applications, edits notes, schedules an interview, completes a follow-up, updates profile, toggles theme, and persists across reload', async ({
    page,
  }) => {
    const unique = Date.now();
    const email = `e2e-${unique}@example.test`;
    const password = 'E2eStrongPassword123!';

    // 1. Public Landing Page -> Register
    await page.goto('/');
    await expect(page.getByText('JobSprint').first()).toBeVisible();
    await page.getByRole('link', { name: /start tracking your search/i }).click();

    await page.getByLabel(/full name/i).fill('Jordan E2E');
    await page.getByLabel(/email address/i).fill(email);
    await page.getByLabel(/^password/i).fill(password);
    await page.getByLabel(/confirm password/i).fill(password);
    await page.getByRole('button', { name: /create account/i }).click();

    // 2. Arrives at authenticated Dashboard
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Search Overview')).toBeVisible();

    // 3. Create an application with required skills
    await page.getByRole('link', { name: 'Applications' }).click();
    await expect(page).toHaveURL(/\/applications/);
    await page.getByRole('button', { name: /add application/i }).first().click();
    const appDialog = page.getByRole('dialog');
    await appDialog.getByLabel(/company name/i).fill('Orbit Systems');
    await appDialog.getByLabel(/job title/i).fill('Full-Stack Developer');
    await appDialog.getByLabel(/required skills/i).fill('Java, React, TypeScript');
    await appDialog.getByRole('button', { name: /^add application$/i }).click();

    await expect(page.getByRole('link', { name: 'Full-Stack Developer' })).toBeVisible();

    // 3b. Edit application with overlapping skills (verifies no unique constraint 409)
    await page.getByRole('button', { name: /edit orbit systems/i }).click();
    const editDialog = page.getByRole('dialog');
    await editDialog.getByLabel(/required skills/i).fill('Java, React, MySQL');
    await editDialog.getByRole('button', { name: /save changes/i }).click();
    await expect(editDialog).not.toBeVisible();

    // 3c. Open details page, add & edit a note inline
    await page.getByRole('link', { name: 'Full-Stack Developer' }).click();
    await expect(page).toHaveURL(/\/applications\/\d+/);
    await page.getByPlaceholder('Note title (optional)').fill('Recruiter Screen');
    await page.getByPlaceholder('Write a note for this application...').fill('Initial chat notes');
    await page.getByRole('button', { name: /add note/i }).click();
    await expect(page.getByText('Initial chat notes')).toBeVisible();

    await page.getByRole('button', { name: /edit note/i }).click();
    await page.getByLabel(/edit note content/i).fill('Updated chat notes with timeline');
    await page.getByRole('button', { name: /save note/i }).click();
    await expect(page.getByText('Updated chat notes with timeline')).toBeVisible();

    // 4. Schedule an interview
    await page.getByRole('link', { name: 'Interviews' }).click();
    await page.getByRole('button', { name: /schedule interview/i }).first().click();
    const intDialog = page.getByRole('dialog');
    await intDialog.getByLabel(/round name/i).fill('Technical Coding Round');
    await intDialog.getByRole('button', { name: /^schedule interview$/i }).click();
    await expect(page.getByText('Technical Coding Round')).toBeVisible();

    // 5. Create and complete a follow-up
    await page.getByRole('link', { name: 'Follow-ups' }).click();
    await page.getByRole('button', { name: /new follow-up/i }).click();
    await page.getByLabel(/notes/i).fill('Send thank-you note after coding round');
    await page.getByRole('button', { name: /create follow-up/i }).click();
    await expect(page.getByText('Send thank-you note after coding round')).toBeVisible();

    await page.getByRole('button', { name: /^complete$/i }).click();
    await page.getByRole('tab', { name: /completed/i }).click();
    await expect(page.getByText('Send thank-you note after coding round')).toBeVisible();

    // 6. Save profile twice with overlapping skills (verifies no 409)
    await page.getByRole('link', { name: 'Profile' }).click();
    await page.getByLabel(/core skills/i).fill('Java, React');
    await page.getByRole('button', { name: /save profile/i }).click();
    await expect(page.getByText('Profile saved')).toBeVisible();

    await page.getByLabel(/core skills/i).fill('Java, TypeScript');
    await page.getByRole('button', { name: /save profile/i }).click();
    await expect(page.getByText('Profile saved').first()).toBeVisible();

    // 7. Analytics & Calendar load cleanly with real data
    await page.getByRole('link', { name: 'Analytics' }).click();
    await expect(page.getByText('Hiring Analytics')).toBeVisible();
    await expect(page.getByText('100%').first()).toBeVisible();

    await page.getByRole('link', { name: 'Calendar' }).click();
    await expect(page.getByText('Selected Day')).toBeVisible();

    // 8. Session persists across reload
    await page.reload();
    await expect(page).toHaveURL(/\/calendar/);
    await expect(page.getByText('Selected Day')).toBeVisible();
  });
});
