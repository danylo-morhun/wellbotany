import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { importMediaPath } from "../../scripts/lib/upload-media";

const png = (background: string) =>
  sharp({ create: { width: 4, height: 4, channels: 3, background } })
    .png()
    .toBuffer();

describe("importMediaPath", () => {
  it("names a file by folder, EAN and content", async () => {
    const path = await importMediaPath("products/norsa", "5901234567890", await png("red"));
    expect(path).toMatch(/^products\/norsa\/5901234567890-[0-9a-f]{8}\.png$/);
    expect(await importMediaPath("products/norsa", "5901234567890", await png("blue"))).not.toBe(
      path,
    );
  });

  it("refuses names that leave the store or reach the shell", async () => {
    const bytes = await png("red");
    await expect(importMediaPath("products", "../x", bytes)).rejects.toThrow("unsafe");
    await expect(importMediaPath("products", "a;rm", bytes)).rejects.toThrow("unsafe");
  });
});
