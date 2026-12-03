import { test, expect, type Page } from "@playwright/test";

// KAN-113 — the floating Page Tour button (bottom-left, see TourHelpButton.tsx) must
// never sit on top of other content. Earlier rounds fixed it covering Save/primary-action
// buttons; QA round 15 found it still covering plain row labels ("Tax Configuration",
// "Allow Takeaway Ordering" on Owner > Settings) because the old collision check only
// looked for interactive elements, not text. This checks the button's own bounding box
// doesn't intersect any visible text element's box, at both a desktop and a mobile width.
const OWNER_EMAIL = process.env.E2E_OWNER_EMAIL;
const OWNER_PASSWORD = process.env.E2E_OWNER_PASSWORD;
const BUSINESS_SLUG = process.env.E2E_BUSINESS_SLUG;

const hasOwnerFixture = !!OWNER_EMAIL && !!OWNER_PASSWORD && !!BUSINESS_SLUG;

test.describe("Page Tour floating button never overlaps page content (KAN-113)", () => {
    test.skip(!hasOwnerFixture, "Needs E2E_OWNER_EMAIL/E2E_OWNER_PASSWORD/E2E_BUSINESS_SLUG — see e2e/README.md");

    for (const viewport of [{ width: 935, height: 800 }, { width: 375, height: 800 }]) {
        test(`Settings page, ${viewport.width}px wide`, async ({ page }) => {
            await page.setViewportSize(viewport);
            await loginAsOwner(page);
            await page.goto(`/manage/${BUSINESS_SLUG}/owner/settings`);

            const tourButton = page.getByRole("button", { name: /take.*tour|start.*tour/i });
            await expect(tourButton).toBeVisible();
            const buttonBox = await tourButton.boundingBox();
            expect(buttonBox).toBeTruthy();

            // Scroll through the page in a few steps and re-check at each: the button is meant
            // to lift out of the way of whatever label/button currently sits at its corner.
            const scrollSteps = 5;
            for (let i = 0; i <= scrollSteps; i++) {
                await page.evaluate(
                    (frac) => window.scrollTo(0, frac * (document.body.scrollHeight - window.innerHeight)),
                    i / scrollSteps,
                );
                await page.waitForTimeout(100);

                const box = await tourButton.boundingBox();
                if (!box) continue;

                const overlappingText = await page.evaluate(
                    ({ x, y, width, height }) => {
                        const points: [number, number][] = [
                            [x + 2, y + 2],
                            [x + width - 2, y + 2],
                            [x + 2, y + height - 2],
                            [x + width - 2, y + height - 2],
                        ];
                        const texts: string[] = [];
                        for (const [px, py] of points) {
                            for (const el of document.elementsFromPoint(px, py)) {
                                const isOwnButton = el.closest('[aria-label*="tour" i]');
                                if (isOwnButton) continue;
                                const hasOwnText = Array.from(el.childNodes).some(
                                    (n) => n.nodeType === Node.TEXT_NODE && !!n.textContent?.trim(),
                                );
                                if (hasOwnText) texts.push(el.textContent?.trim() ?? "");
                            }
                        }
                        return texts;
                    },
                    box,
                );

                expect(overlappingText, `Page Tour button overlaps visible text at scroll step ${i}`).toEqual([]);
            }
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
