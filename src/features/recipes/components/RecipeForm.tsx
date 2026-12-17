"use client";

import type { Recipe, RecipeIngredient } from "@prisma/client";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { MediaDropzone } from "@/components/ui/media-dropzone";
import { FaqEditor } from "@/features/products/components/editor/FaqEditor";
import {
  Field,
  Section,
  Switch,
  TextArea,
  TextInput,
} from "@/features/products/components/editor/fields";
import { type PickerOption, SearchSelect } from "@/features/products/components/editor/Pickers";
import { SeoPreview } from "@/features/products/components/editor/SeoPreview";
import { useUnsavedChanges } from "@/features/products/components/editor/useUnsavedChanges";
import type { FaqRow } from "@/lib/faq-text";
import { shopUrl } from "@/lib/shop-url";
import { slugify } from "@/lib/slugify";
import { toast } from "@/lib/toast";
import { deleteRecipe, saveRecipe } from "../actions";
import { RECIPE_TAGS, type RecipeTag, readSteps, type SaveRecipeInput } from "../schema";

interface Props {
  recipe?: Recipe & { ingredients: RecipeIngredient[] };
  products: PickerOption[];
}

type Ingredient = { amountPl: string; namePl: string; productId: string };

type Values = {
  titlePl: string;
  slug: string;
  excerptPl: string;
  introPl: string;
  ingredients: Ingredient[];
  steps: string[];
  prepMinutes: string;
  cookMinutes: string;
  servings: string;
  yieldPl: string;
  images: string[];
  tags: RecipeTag[];
  faq: FaqRow[];
  metaTitlePl: string;
  metaDescPl: string;
  isPublished: boolean;
};

const num = (v: number | null | undefined) => (v == null ? "" : String(v));
const toInt = (v: string) => (v.trim() === "" ? undefined : Number.parseInt(v, 10));

function initialValues(recipe?: Props["recipe"]): Values {
  return {
    titlePl: recipe?.titlePl ?? "",
    slug: recipe?.slug ?? "",
    excerptPl: recipe?.excerptPl ?? "",
    introPl: recipe?.introPl ?? "",
    ingredients: recipe?.ingredients.map((i) => ({
      amountPl: i.amountPl ?? "",
      namePl: i.namePl,
      productId: i.productId ?? "",
    })) ?? [{ amountPl: "", namePl: "", productId: "" }],
    steps: recipe ? readSteps(recipe.steps).map((s) => s.text) : [""],
    prepMinutes: num(recipe?.prepMinutes),
    cookMinutes: num(recipe?.cookMinutes),
    servings: num(recipe?.servings),
    yieldPl: recipe?.yieldPl ?? "",
    images: recipe?.images ?? [],
    tags: (recipe?.tags ?? []).filter((t): t is RecipeTag => t in RECIPE_TAGS),
    faq: Array.isArray(recipe?.faqPl) ? (recipe.faqPl as FaqRow[]) : [],
    metaTitlePl: recipe?.metaTitlePl ?? "",
    metaDescPl: recipe?.metaDescPl ?? "",
    isPublished: recipe?.isPublished ?? false,
  };
}

function toPayload(v: Values, id?: string): SaveRecipeInput {
  return {
    id,
    slug: v.slug.trim(),
    titlePl: v.titlePl.trim(),
    excerptPl: v.excerptPl.trim(),
    introPl: v.introPl,
    ingredients: v.ingredients
      .filter((i) => i.namePl.trim())
      .map((i) => ({
        amountPl: i.amountPl.trim() || undefined,
        namePl: i.namePl.trim(),
        productId: i.productId || undefined,
      })),
    steps: v.steps.map((text) => ({ text: text.trim() })).filter((s) => s.text),
    prepMinutes: toInt(v.prepMinutes),
    cookMinutes: toInt(v.cookMinutes),
    servings: toInt(v.servings),
    yieldPl: v.yieldPl.trim() || undefined,
    images: v.images,
    tags: v.tags,
    faqPl: v.faq.map((r) => ({ q: r.q.trim(), a: r.a.trim() })).filter((r) => r.q && r.a),
    metaTitlePl: v.metaTitlePl.trim() || undefined,
    metaDescPl: v.metaDescPl.trim() || undefined,
    isPublished: v.isPublished,
  };
}

const FIELD_LABELS: Record<string, string> = {
  slug: "Adres",
  titlePl: "Tytuł",
  excerptPl: "Lead",
  ingredients: "Składniki",
  steps: "Kroki",
  images: "Zdjęcia",
  metaTitlePl: "Meta tytuł",
  metaDescPl: "Meta opis",
};

function firstValidationError(fieldErrors: unknown): string | undefined {
  if (!fieldErrors || typeof fieldErrors !== "object") return undefined;
  for (const [field, value] of Object.entries(fieldErrors as Record<string, unknown>)) {
    const messages = (value as { _errors?: string[] } | undefined)?._errors;
    if (messages?.length) return `${FIELD_LABELS[field] ?? field}: ${messages[0]}`;
  }
  return undefined;
}

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function RowButtons({
  onUp,
  onDown,
  onRemove,
  label,
}: {
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
  label: string;
}) {
  const cls =
    "flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted";
  return (
    <div className="flex shrink-0">
      <button type="button" aria-label={`${label}: w górę`} onClick={onUp} className={cls}>
        <ArrowUp className="size-4" />
      </button>
      <button type="button" aria-label={`${label}: w dół`} onClick={onDown} className={cls}>
        <ArrowDown className="size-4" />
      </button>
      <button
        type="button"
        aria-label={`${label}: usuń`}
        onClick={onRemove}
        className={`${cls} text-destructive hover:bg-destructive/10`}
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

export function RecipeForm({ recipe, products }: Props) {
  const router = useRouter();
  const [baseline, setBaseline] = useState(() => initialValues(recipe));
  const [values, setValues] = useState(baseline);
  const [slugManual, setSlugManual] = useState(Boolean(recipe));
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = useCallback(<K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
  }, []);
  const payload = useMemo(() => toPayload(values, recipe?.id), [values, recipe?.id]);
  const dirty = useMemo(
    () => JSON.stringify(payload) !== JSON.stringify(toPayload(baseline, recipe?.id)),
    [payload, baseline, recipe?.id],
  );
  useUnsavedChanges(dirty);

  const { execute: execSave, isPending: saving } = useAction(saveRecipe, {
    onSuccess: ({ data }) => {
      toast.success(recipe ? "Zapisano zmiany" : "Przepis utworzony");
      setBaseline(values);
      if (!recipe && data?.id) router.push(`/admin/przepisy/${data.id}`);
      else router.refresh();
    },
    onError: ({ error }) =>
      toast.error(
        error?.serverError ??
          firstValidationError(error?.validationErrors) ??
          "Błąd zapisu przepisu",
      ),
  });
  const { execute: execDelete, isPending: deleting } = useAction(deleteRecipe, {
    onSuccess: () => {
      setBaseline(values);
      router.push("/admin/przepisy");
    },
    onError: ({ error }) => toast.error(error?.serverError ?? "Błąd usuwania przepisu"),
  });

  const save = useCallback(() => execSave(payload), [execSave, payload]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirty || !recipe) save();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dirty, recipe, save]);

  const setIngredient = (i: number, patch: Partial<Ingredient>) =>
    set(
      "ingredients",
      values.ingredients.map((row, j) => (j === i ? { ...row, ...patch } : row)),
    );

  return (
    <div>
      {(dirty || !recipe) && (
        <div className="sticky top-16 z-20 mb-4 flex items-center gap-3 rounded-xl bg-foreground py-2 pr-2 pl-4 text-sm text-background shadow-float">
          <span className="flex-1 font-medium">
            {recipe ? "Niezapisane zmiany" : "Nowy przepis — nie zapisano"}
          </span>
          {recipe && (
            <button
              type="button"
              onClick={() => setValues(baseline)}
              className="h-8 rounded-lg px-3 font-medium text-background/80 hover:bg-background/10 hover:text-background"
            >
              Odrzuć
            </button>
          )}
          <Button onClick={save} disabled={saving} className="h-8 px-3">
            {saving ? "Zapisywanie…" : recipe ? "Zapisz" : "Utwórz przepis"}
            <kbd className="ml-1 hidden rounded bg-background/15 px-1 text-xs sm:inline">⌘S</kbd>
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <Section title="Przepis">
            <Field
              label="Tytuł (H1)"
              htmlFor="titlePl"
              counter={{ value: values.titlePl.length, max: 200 }}
            >
              <TextInput
                id="titlePl"
                value={values.titlePl}
                onChange={(e) => {
                  set("titlePl", e.target.value);
                  if (!slugManual) set("slug", slugify(e.target.value));
                }}
                className="h-10 text-base font-medium"
              />
            </Field>
            <Field
              label="Lead"
              htmlFor="excerptPl"
              hint="1–2 zdania pod tytułem i na liście przepisów."
              counter={{ value: values.excerptPl.length, max: 300, ideal: 200 }}
            >
              <TextArea
                id="excerptPl"
                value={values.excerptPl}
                maxLength={300}
                onChange={(e) => set("excerptPl", e.target.value)}
              />
            </Field>
            <Field
              label="Wstęp (HTML, opcjonalnie)"
              htmlFor="introPl"
              hint="Dozwolone: p, h2, h3, ul, li, strong, a. Bez oświadczeń zdrowotnych."
            >
              <TextArea
                id="introPl"
                value={values.introPl}
                onChange={(e) => set("introPl", e.target.value)}
                className="min-h-32 font-mono text-xs"
              />
            </Field>
          </Section>

          <Section
            title="Składniki"
            description="Produkt ze sklepu daje link w przepisie i blok „Przepisy z tym produktem” na jego stronie."
          >
            <ul className="space-y-3">
              {values.ingredients.map((row, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: rows have no id until saved
                <li key={i} className="flex flex-wrap items-start gap-2">
                  <TextInput
                    aria-label={`Składnik ${i + 1}: ilość`}
                    placeholder="1 łyżeczka"
                    value={row.amountPl}
                    onChange={(e) => setIngredient(i, { amountPl: e.target.value })}
                    className="w-32"
                  />
                  <TextInput
                    aria-label={`Składnik ${i + 1}: nazwa`}
                    placeholder="matcha"
                    value={row.namePl}
                    onChange={(e) => setIngredient(i, { namePl: e.target.value })}
                    className="min-w-40 flex-1"
                  />
                  <div className="w-64">
                    <SearchSelect
                      value={row.productId}
                      onChange={(productId) => setIngredient(i, { productId })}
                      options={products}
                      placeholder="Produkt ze sklepu (opcjonalnie)"
                      searchPlaceholder="Szukaj produktu…"
                    />
                  </div>
                  <RowButtons
                    label={`Składnik ${i + 1}`}
                    onUp={() => set("ingredients", move(values.ingredients, i, i - 1))}
                    onDown={() => set("ingredients", move(values.ingredients, i, i + 1))}
                    onRemove={() =>
                      set(
                        "ingredients",
                        values.ingredients.filter((_, j) => j !== i),
                      )
                    }
                  />
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() =>
                set("ingredients", [
                  ...values.ingredients,
                  { amountPl: "", namePl: "", productId: "" },
                ])
              }
              className="mt-2 flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary hover:bg-secondary"
            >
              <Plus className="size-4" aria-hidden />
              Dodaj składnik
            </button>
          </Section>

          <Section title="Przygotowanie">
            <ol className="space-y-3">
              {values.steps.map((text, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: steps have no id
                <li key={i} className="flex items-start gap-2">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-primary">
                    {i + 1}
                  </span>
                  <TextArea
                    aria-label={`Krok ${i + 1}`}
                    value={text}
                    onChange={(e) =>
                      set(
                        "steps",
                        values.steps.map((s, j) => (j === i ? e.target.value : s)),
                      )
                    }
                    className="flex-1"
                  />
                  <RowButtons
                    label={`Krok ${i + 1}`}
                    onUp={() => set("steps", move(values.steps, i, i - 1))}
                    onDown={() => set("steps", move(values.steps, i, i + 1))}
                    onRemove={() =>
                      set(
                        "steps",
                        values.steps.filter((_, j) => j !== i),
                      )
                    }
                  />
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => set("steps", [...values.steps, ""])}
              className="mt-2 flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary hover:bg-secondary"
            >
              <Plus className="size-4" aria-hidden />
              Dodaj krok
            </button>
          </Section>

          <Section
            title="Najczęstsze pytania"
            description="Pokazywane pod przepisem i jako dane strukturalne FAQ."
          >
            <FaqEditor value={values.faq} onChange={(rows) => set("faq", rows)} />
          </Section>

          <Section title="Wyszukiwarki">
            <SeoPreview
              slug={values.slug}
              pathLabel="przepisy"
              title={values.metaTitlePl || values.titlePl}
              description={values.metaDescPl || values.excerptPl}
            />
            <Field
              label="Meta tytuł"
              htmlFor="metaTitlePl"
              hint="Puste = tytuł przepisu."
              counter={{ value: values.metaTitlePl.length, max: 70, ideal: 60 }}
            >
              <TextInput
                id="metaTitlePl"
                value={values.metaTitlePl}
                maxLength={70}
                placeholder={values.titlePl}
                onChange={(e) => set("metaTitlePl", e.target.value)}
              />
            </Field>
            <Field
              label="Meta opis"
              htmlFor="metaDescPl"
              hint="Puste = lead."
              counter={{ value: values.metaDescPl.length, max: 170, ideal: 155 }}
            >
              <TextArea
                id="metaDescPl"
                value={values.metaDescPl}
                maxLength={170}
                placeholder={values.excerptPl}
                onChange={(e) => set("metaDescPl", e.target.value)}
              />
            </Field>
          </Section>
        </div>

        <aside className="space-y-6">
          <Section title="Publikacja">
            <Switch
              label="Opublikowany"
              description={
                values.isPublished
                  ? "Widoczny na /przepisy"
                  : values.images.length === 0
                    ? "Szkic — do publikacji potrzebne zdjęcie"
                    : "Szkic — niewidoczny"
              }
              checked={values.isPublished}
              onChange={(v) => set("isPublished", v)}
            />
            {recipe?.isPublished && (
              <a
                href={shopUrl(`/przepisy/${recipe.slug}`)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                Zobacz w sklepie
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
          </Section>

          <Section
            title="Zdjęcia"
            description="Prawdziwe zdjęcie gotowej potrawy z produktem w kadrze, min. 1200 px. Pierwsze = główne."
          >
            {values.images.length > 0 && (
              <ul className="grid grid-cols-2 gap-2">
                {values.images.map((src, i) => (
                  <li
                    key={src}
                    className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted"
                  >
                    <Image src={src} alt="" fill className="object-cover" sizes="150px" />
                    <div className="absolute top-1 right-1 flex gap-1">
                      {i > 0 && (
                        <button
                          type="button"
                          aria-label="Ustaw jako główne"
                          onClick={() => set("images", move(values.images, i, 0))}
                          className="flex size-7 items-center justify-center rounded-md bg-background/90 shadow-sm"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Usuń zdjęcie"
                        onClick={() =>
                          set(
                            "images",
                            values.images.filter((s) => s !== src),
                          )
                        }
                        className="flex size-7 items-center justify-center rounded-md bg-background/90 text-destructive shadow-sm"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <MediaDropzone
              folder="recipes"
              variant="button"
              onUploaded={(url) => setValues((v) => ({ ...v, images: [...v.images, url] }))}
            />
          </Section>

          <Section title="Czas i porcje">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Przygotowanie (min)" htmlFor="prepMinutes">
                <TextInput
                  id="prepMinutes"
                  type="number"
                  min={0}
                  value={values.prepMinutes}
                  onChange={(e) => set("prepMinutes", e.target.value)}
                />
              </Field>
              <Field label="Gotowanie (min)" htmlFor="cookMinutes">
                <TextInput
                  id="cookMinutes"
                  type="number"
                  min={0}
                  value={values.cookMinutes}
                  onChange={(e) => set("cookMinutes", e.target.value)}
                />
              </Field>
              <Field label="Porcje" htmlFor="servings">
                <TextInput
                  id="servings"
                  type="number"
                  min={1}
                  value={values.servings}
                  onChange={(e) => set("servings", e.target.value)}
                />
              </Field>
              <Field label="Wychodzi" htmlFor="yieldPl" hint="np. 2 kubki">
                <TextInput
                  id="yieldPl"
                  value={values.yieldPl}
                  maxLength={60}
                  onChange={(e) => set("yieldPl", e.target.value)}
                />
              </Field>
            </div>
          </Section>

          <Section title="Rodzaj">
            <div className="space-y-2">
              {(Object.keys(RECIPE_TAGS) as RecipeTag[]).map((t) => (
                <label key={t} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={values.tags.includes(t)}
                    onChange={(e) =>
                      set(
                        "tags",
                        e.target.checked ? [...values.tags, t] : values.tags.filter((x) => x !== t),
                      )
                    }
                    className="size-4 accent-primary"
                  />
                  {RECIPE_TAGS[t]}
                </label>
              ))}
            </div>
          </Section>

          <Section title="Adres URL">
            <Field label="Adres URL" htmlFor="slug">
              <div className="flex items-center overflow-hidden rounded-lg border border-border bg-muted/60 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/15">
                <span className="pl-3 text-xs text-muted-foreground">/przepisy/</span>
                <input
                  id="slug"
                  value={values.slug}
                  onChange={(e) => {
                    setSlugManual(true);
                    set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"));
                  }}
                  className="h-9 min-w-0 flex-1 bg-background px-2 font-mono text-xs outline-none"
                />
              </div>
            </Field>
          </Section>

          {recipe && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-4" aria-hidden />
              Usuń przepis
            </button>
          )}
        </aside>
      </div>

      {recipe && (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="Usuń przepis"
          description={`Czy na pewno chcesz usunąć „${recipe.titlePl}"? Tej operacji nie można cofnąć.`}
          pending={deleting}
          onConfirm={() => execDelete({ id: recipe.id })}
        />
      )}
    </div>
  );
}
