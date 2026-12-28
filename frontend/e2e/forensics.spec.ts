import { expect, test } from "@playwright/test";
import path from "path";

const FIXTURES_DIR = path.resolve(__dirname, "../../backend/tests/fixtures");

test.describe("REAL OR NOT? — End-to-End Forensics Lab", () => {
  test("renders editorial hero, enforces unchecked consent, and rejects SVG", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "REAL OR NOT?" })).toBeVisible();
    await expect(page.getByText("Can we trust what we see?", { exact: true })).toBeVisible();
    await expect(page.getByText("Don't just look. Investigate.", { exact: true })).toBeVisible();

    const consentCheckbox = page.locator("#hf-consent-checkbox");
    await expect(consentCheckbox).not.toBeChecked();

    // Attempt to upload an SVG file — must be rejected client-side
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "malicious.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
    });

    await expect(
      page.getByRole("form", { name: "Image forensic upload form" }).getByRole("alert")
    ).toContainText("SVG files are rejected");
  });

  test("analyzes C.jpg without AI consent, expands details, copies SHA-256, exports JSON, and clears", async ({
    page,
  }) => {
    await page.goto("/");

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(path.join(FIXTURES_DIR, "C.jpg"));

    await page.getByRole("button", { name: "ANALYZE AN IMAGE" }).click();

    const dashboard = page.getByTestId("results-dashboard");
    await expect(dashboard).toBeVisible({ timeout: 30_000 });

    // Verify all 5 modules rendered with real backend results
    await expect(page.getByText("UNTRUSTED SIGNER", { exact: true })).toBeVisible();
    await expect(page.getByText("Skipped (no consent)", { exact: true })).toBeVisible();
    await expect(page.getByText("WHAT THIS RESULT DOES NOT PROVE")).toBeVisible();
    await expect(page.getByText("Deleted from storage")).toBeVisible();

    // SHA-256 digest present (64 hex chars)
    const digest = await page.getByTestId("sha256-digest").innerText();
    expect(digest.trim()).toMatch(/^[a-f0-9]{64}$/);

    // Expand C2PA technical details
    await page.getByRole("button", { name: /Expand technical details/i }).click();
    await expect(page.getByText(/active_manifest/)).toBeVisible();

    // Download JSON report
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download JSON report/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^real-or-not-report-[a-f0-9]{12}\.json$/);

    // Clear & delete results returns to uploader
    await page.getByRole("button", { name: /Clear & delete results/i }).click();
    await expect(page.getByRole("button", { name: "ANALYZE AN IMAGE" })).toBeVisible();
  });

  test("analyzes earth_apollo17.jpg WITH explicit Hugging Face consent (live model)", async ({
    page,
  }) => {
    await page.goto("/");

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(path.join(FIXTURES_DIR, "earth_apollo17.jpg"));
    await page.locator("#hf-consent-checkbox").check();

    await page.getByRole("button", { name: "ANALYZE AN IMAGE" }).click();

    const dashboard = page.getByTestId("results-dashboard");
    await expect(dashboard).toBeVisible({ timeout: 45_000 });

    await expect(page.getByText("NO CREDENTIALS FOUND", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Ateeqq/ai-vs-human-image-detector", { exact: true })
    ).toBeVisible();
    await expect(page.getByText("Inference completed", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Model signal consistent with non-synthetic imagery.", { exact: true })
    ).toBeVisible();
  });

  for (const vp of [
    { name: "mobile-375", width: 375, height: 812 },
    { name: "mobile-430", width: 430, height: 932 },
    { name: "tablet-768", width: 768, height: 1024 },
    { name: "desktop-1440", width: 1440, height: 900 },
    { name: "desktop-1920", width: 1920, height: 1080 },
  ]) {
    test(`responsive layout has no horizontal overflow at ${vp.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "REAL OR NOT?" })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow).toBe(false);
    });
  }
});
