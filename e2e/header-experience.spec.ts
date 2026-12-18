import { test, expect } from "./fixtures";

test.use({ hasExtension: false });

test("navigation stays usable at narrow, tablet and desktop widths", async ({ page }) => {
  await page.goto("/developers");
  for (const width of [320, 390, 768, 1024, 1200, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width < 1200) {
      const toggle = page.getByRole("button", { name: "Toggle menu" });
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await expect(page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Developers · Data API" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(toggle).toBeFocused();
    } else {
      await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Developers" })).toHaveAttribute("aria-current", "page");
      await page.getByRole("button", { name: "Resources", exact: true }).click();
      await expect(page.locator("#header-resources").getByRole("link", { name: /Exchange rates/ })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator("#header-resources")).toHaveCount(0);
    }
  }
});

test("the homepage keeps a single extension action in the header", async ({ page, isMobile }) => {
  test.skip(isMobile, "Desktop extension installation only");
  await page.goto("/");
  await expect(page.getByRole("button", { name: /^Add to (Chrome|browser|Edge)$/ })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Chrome extension", exact: true })).toHaveCount(0);
  await expect(page.locator("footer").getByRole("button", { name: /Chrome|extension/i })).toHaveCount(0);
  await page.setViewportSize({ width: 768, height: 800 });
  await page.getByRole("button", { name: "Toggle menu" }).click();
  await expect(page.getByRole("button", { name: /^Add to (Chrome|browser|Edge)/ })).toHaveCount(1);
});
