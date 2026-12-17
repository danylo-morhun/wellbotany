import { describe, expect, it } from "vitest";
import {
  isSafeMediaPath,
  mediaPathOf,
  migratedUrl,
  migrateUrlsInText,
} from "@/lib/media/media-path";
import { uploadPath } from "@/lib/media/upload-name";
import { variantSteps } from "@/lib/media/variants";

const CLD = "https://res.cloudinary.com/mziv7pqu/image/upload";

describe("migratedUrl", () => {
  it("keeps the Cloudinary public id as the media path", () => {
    expect(migratedUrl(`${CLD}/v1796838803/banners/prezent-yogi-desktop-2026.png`)).toBe(
      "https://wellbotany.pl/media/banners/prezent-yogi-desktop-2026.png",
    );
    expect(migratedUrl(`${CLD}/v1/lclctddsn3elxuget9id.jpg`)).toBe(
      "https://wellbotany.pl/media/lclctddsn3elxuget9id.jpg",
    );
  });

  it("gives ids with spaces or Polish letters a plain ASCII path", () => {
    expect(
      migratedUrl(`${CLD}/v1/products/flagolie/FLAGOLIE-%C5%9AWINBEZZAPACHOWA%20BL%20170G.jpg`),
    ).toBe("https://wellbotany.pl/media/products/flagolie/FLAGOLIE-SWINBEZZAPACHOWA-BL-170G.jpg");
  });

  it("leaves other clouds and hosts alone", () => {
    expect(migratedUrl("https://res.cloudinary.com/other/image/upload/v1/a.jpg")).toBeNull();
    expect(migratedUrl("https://wellbotany.pl/media/a.jpg")).toBeNull();
  });

  it("rewrites every URL inside markdown", () => {
    expect(migrateUrlsInText(`![a](${CLD}/v1/poradnik/a.jpg) i <img src="${CLD}/v2/b.png">`)).toBe(
      '![a](https://wellbotany.pl/media/poradnik/a.jpg) i <img src="https://wellbotany.pl/media/b.png">',
    );
  });
});

describe("mediaPathOf", () => {
  it("refuses paths that leave the store or are not images", () => {
    expect(mediaPathOf("https://wellbotany.pl/media/../etc/passwd.jpg")).toBeNull();
    expect(mediaPathOf("https://wellbotany.pl/media/.env")).toBeNull();
    expect(isSafeMediaPath("products/a.svg")).toBe(false);
    expect(isSafeMediaPath("products/x/a.webp")).toBe(true);
  });
});

describe("uploadPath", () => {
  it("makes a plain ASCII name with a content hash", () => {
    expect(uploadPath("products", "Zdjęcie Łąka (1).JPG", "jpeg", "3f9a0c1bdeadbeef")).toBe(
      "uploads/products/zdjecie-laka-1-3f9a0c1b.jpg",
    );
    expect(uploadPath("blog", "???.png", "png", "abcdef0123")).toBe(
      "uploads/blog/zdjecie-abcdef01.png",
    );
  });
});

describe("variantSteps", () => {
  it("pads small merchant images and limits big ones", () => {
    expect(variantSteps("merchant", 400, 900)).toEqual([{ op: "pad", size: 800 }]);
    expect(variantSteps("merchant", 2000, 2000)).toEqual([{ op: "limit", width: 1200 }]);
  });

  it("keeps the bottom 56 % of a shade card", () => {
    expect(variantSteps("merchant-shade", 1000, 1000)[0]).toEqual({
      op: "crop",
      top: 440,
      width: 1000,
      height: 560,
    });
  });

  it("fills the recipe ratios at 1200 px", () => {
    expect(variantSteps("r16x9", 3000, 2000)).toEqual([{ op: "fill", width: 1200, height: 675 }]);
  });
});
