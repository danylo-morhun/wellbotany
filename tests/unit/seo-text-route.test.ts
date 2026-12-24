import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const table = () => ({ findUnique: vi.fn(), updateMany: vi.fn() });
const prisma = { product: table(), post: table(), brand: table() };
const revalidateTag = vi.fn();
vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("next/cache", () => ({ revalidateTag }));
vi.mock("@/features/blog/lib/queries", () => ({ POSTS_TAG: "posts" }));

const { GET, POST } = await import("@/app/api/seo-text/route");

const URL_ = "https://wellbotany.pl/api/seo-text";
const post = (body: unknown, token = "seo-s3cret") =>
  POST(
    new Request(URL_, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  );
const edit = {
  type: "product",
  slug: "best-b12",
  field: "metaTitlePl",
  before: null,
  after: "Witamina B12 metylokobalamina – 60 kapsułek",
};

beforeEach(() => {
  vi.clearAllMocks();
  for (const t of Object.values(prisma)) t.updateMany.mockResolvedValue({ count: 1 });
  vi.stubEnv("SEO_TEXT_SECRET", "seo-s3cret");
});
afterEach(() => vi.unstubAllEnvs());

describe("/api/seo-text", () => {
  it("changes one field when the old text matches", async () => {
    expect((await post(edit)).status).toBe(200);
    expect(prisma.product.updateMany).toHaveBeenCalledWith({
      where: { slug: "best-b12", metaTitlePl: null },
      data: { metaTitlePl: edit.after },
    });
    expect(revalidateTag).toHaveBeenCalledWith("products", { expire: 0 });
  });

  it("refuses when the text changed meanwhile", async () => {
    prisma.product.updateMany.mockResolvedValue({ count: 0 });
    expect((await post(edit)).status).toBe(409);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("refuses other fields, long or HTML text and medicinal claims", async () => {
    for (const bad of [
      { field: "pricePln", after: "10" },
      { field: "slug" },
      { type: "brand" },
      { type: "order" },
      { before: undefined },
      { after: "x".repeat(71) },
      { after: "Witamina B12 <b>metylokobalamina</b>" },
      { after: "Witamina B12, która leczy zmęczenie" },
      { after: "Suplement zapobiega chorobom serca" },
    ]) {
      expect((await post({ ...edit, ...bad })).status).toBe(400);
    }
    for (const t of Object.values(prisma)) expect(t.updateMany).not.toHaveBeenCalled();
  });

  it("refuses a wrong secret, also when it is unset", async () => {
    expect((await post(edit, "wrong")).status).toBe(401);
    expect((await GET(new Request(`${URL_}?type=brand&slug=yango`))).status).toBe(401);
    vi.stubEnv("SEO_TEXT_SECRET", "");
    expect((await post(edit, "")).status).toBe(401);
  });

  it("reads the current texts", async () => {
    prisma.brand.findUnique.mockResolvedValue({ description: "Marka" });
    const r = await GET(
      new Request(`${URL_}?type=brand&slug=yango`, {
        headers: { authorization: "Bearer seo-s3cret" },
      }),
    );
    expect(await r.json()).toEqual({ ok: true, texts: { description: "Marka" } });
  });
});
