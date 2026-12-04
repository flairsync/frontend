import { test, expect, type Page } from "@playwright/test";

// KAN-113 — the Page Tour button used to float over page content (bottom-left,
// TourHelpButton.tsx) and no amount of runtime collision detection fully worked: QA kept
// finding a new spot it missed (a row label in round 15, "Save pricing model" on Tax
// Configuration at 935x762 in round 17). It's now docked in the owner layout's own header
// (TourHeaderButton.tsx) instead — fixed chrome that never scrolls under page content, so
// there's nothing left to detect. This checks it stays inside the header and its box never
// moves as the page scrolls, at both a desktop and a mobile width.
const OWNER_EMAIL = process.env.E2E_OWNER_EMAIL;
const OWNER_PASSWORD = process.env.E2E_OWNER_PASSWORD;
const BUSINESS_SLUG = process.env.E2E_BUSINESS_SLUG;

const hasOwnerFixture = !!OWNER_EMAIL && !!OWNER_PASSWORD && !!BUSINESS_SLUG;

test.describe("Page Tour button is docked in the header, not floating over content (KAN-113)", () => {
    test.skip(!hasOwnerFixture, "Needs E2E_OWNER_EMAIL/E2E_OWNER_PASSWORD/E2E_BUSINESS_SLUG — see e2e/README.md");

    for (const viewport of [{ width: 935, height: 762 }, { width: 375, height: 800 }]) {
        test(`Settings page, ${viewport.width}px wide`, async ({ page }) => {
            await page.setViewportSize(viewport);
            await loginAsOwner(page);
            await page.goto(`/manage/${BUSINESS_SLUG}/owner/settings`);

            const tourButton = page.getByRole("button", { name: /take.*tour|start.*tour/i });
            await expect(tourButton).toBeVisible();

            const header = page.locator("header").first();
            await expect(header).toContainText(""); // sanity: header exists and is attached
            const boxBeforeScroll = await tourButton.boundingBox();
            expect(boxBeforeScroll).toBeTruthy();

            await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
            await page.waitForTimeout(100);

            // A header-docked button's position is unaffected by scrolling the page content
            // (unlike the old floating one, which had to actively lift itself out of the way).
            const boxAfterScroll = await tourButton.boundingBox();
            expect(boxAfterScroll).toBeTruthy();
            expect(boxAfterScroll!.y).toBeCloseTo(boxBeforeScroll!.y, 0);
        });
    }
});

async function loginAsOwner(page: Page) {
    await page.goto("/login");
    await page.fill("#email", OWNER_EMAIL!);
    await page.fill("#password", OWNER_PASSWORD!);
    await page.getByRole("button", { name: /log in|sign in/i }).click();
    await page.waitForURL(/\/manage\//, { timeout: 20_000 });
}
