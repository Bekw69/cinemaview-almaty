import { test, expect, Page } from "@playwright/test";
async function capture(page: Page, name: string) {
  if (!process.env.CAPTURE) return;
  await page.mouse.move(0, 0);
  await page.waitForTimeout(700);
  await page.screenshot({ path: "test-results/" + name + ".jpg", quality: 85 });
}
async function openHall(page: Page) {
  await page.getByText("Купить билет", { exact: true }).click();
  await page.locator(".times button").last().click();
  await expect(page.locator(".seat")).toHaveCount(96);
}
test("mobile catalogue, filter, schedule and seat layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".film")).toHaveCount(5);
  await capture(page, "mobile");
  await page.getByLabel("Жанр").selectOption("Триллер");
  await expect(page.locator(".film")).toHaveCount(1);
  await page.getByRole("button", { name: "Следующий фильм" }).click();
  await expect(page.locator("h1")).toHaveText("Красная линия");
  await openHall(page);
  await page.locator(".seat:enabled").first().click();
  await capture(page, "seats-mobile");
  expect(
    await page
      .locator("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBeTruthy();
});
test("two independent viewers see a multi-seat hold and its cancellation live", async ({
  page,
  browser,
}) => {
  const other = await browser.newPage();
  try {
    await Promise.all(
      [page, other].map(async (p) => {
        await p.goto("/");
        await openHall(p);
      }),
    );
    const selected = page.locator(".seat:enabled");
    const names = await Promise.all(
      [0, 1].map((i) => selected.nth(i).getAttribute("aria-label")),
    );
    for (const name of names)
      await page.getByLabel(name!, { exact: true }).click();
    await page.getByText("Забронировать", { exact: true }).click();
    await expect(page.locator(".timer")).toBeVisible();
    for (const name of names)
      await expect(other.getByLabel(name!, { exact: true })).toBeDisabled();
    await page.getByText("Отменить бронь", { exact: true }).click();
    await expect(
      page.getByText("Бронь отменена", { exact: true }),
    ).toBeVisible();
    for (const name of names)
      await expect(other.getByLabel(name!, { exact: true })).toBeEnabled();
  } finally {
    await other.close();
  }
});
test("real hold, 3D camera, replacement, checkout and restored ticket", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.url(), r.status());
  });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("За горизонтом");
  await capture(page, "desktop");
  await page.getByText("Зал в 3D", { exact: true }).click();
  await expect(page.getByText("Общий вид")).toBeVisible();
  await capture(page, "overview");
  await page.getByLabel("Закрыть", { exact: true }).click();
  await openHall(page);
  const free = page.locator(".seat:enabled");
  const first = await free.nth(65).getAttribute("aria-label");
  await free.nth(65).click();
  await capture(page, "seats");
  await page.getByText("Забронировать", { exact: true }).click();
  await expect(page.locator(".viewport span")).toHaveText(first!);
  await capture(page, "eye");
  await page.getByText("Изменить места").click();
  const target = page.locator(".seat:enabled:not(.mine)").nth(50);
  const second = await target.getAttribute("aria-label");
  await target.click();
  await page.getByText("Сохранить замену").click();
  await expect(page.locator(".viewport span")).toHaveText(second!);
  await page.getByText("Оплатить · Демо").click();
  await expect(page.locator(".pass")).toHaveCount(1);
  await expect(page.locator(".pass strong")).toHaveText(second!);
  await capture(page, "ticket");
  await page.reload();
  await page.getByLabel("Мои билеты").click();
  await page.locator(".times button").first().click();
  await expect(page.locator(".pass strong")).toHaveText(second!);
  expect(errors).toEqual([]);
});
