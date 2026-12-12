import type { Metadata } from "next";
import { BestsellerTabs } from "@/app/(shop)/components/BestsellerTabs";
import { BrandStrip } from "@/app/(shop)/components/BrandStrip";
import { FadeInView } from "@/app/(shop)/components/FadeInView";
import { HelpAndGuides } from "@/app/(shop)/components/HelpAndGuides";
import { HerbalistPicks } from "@/app/(shop)/components/HerbalistPicks";
import { HomeAbout } from "@/app/(shop)/components/HomeAbout";
import { HomeBand } from "@/app/(shop)/components/HomeBand";
import { HomeCampaign } from "@/app/(shop)/components/HomeCampaign";
import { HomeCategoryShelf } from "@/app/(shop)/components/HomeCategoryShelf";
import { HomeDeals } from "@/app/(shop)/components/HomeDeals";
import { HomeEntryTiles } from "@/app/(shop)/components/HomeEntryTiles";
import { HomeFoodShelf } from "@/app/(shop)/components/HomeFoodShelf";
import { HomeGiftSets } from "@/app/(shop)/components/HomeGiftSets";
import { HomeHero } from "@/app/(shop)/components/HomeHero";
import { HomeIntro } from "@/app/(shop)/components/HomeIntro";
import { HomeNewArrivals } from "@/app/(shop)/components/HomeNewArrivals";
import { HomeReviews } from "@/app/(shop)/components/HomeReviews";
import { IngredientTiles } from "@/app/(shop)/components/IngredientTiles";
import { NewsletterSection } from "@/app/(shop)/components/NewsletterSection";
import { TrustStrip } from "@/app/(shop)/components/TrustStrip";
import { getBrands } from "@/features/catalog/actions";
import { getHomepageData } from "@/features/catalog/lib/homepage";
import { getHomeGiftSets } from "@/features/gift-sets/lib/homepage";
import { HeroSlider } from "@/features/home/components/HeroSlider";
import { getHomeBanners } from "@/features/home/lib/banners";
import { campaignToRender } from "@/features/home/lib/campaign";
import { HideIfSubscribed } from "@/features/newsletter/components/HideIfSubscribed";
import { isTierPromoLive } from "@/features/promotions/lib/tiered";
import { getHomeReviews } from "@/features/reviews/lib/queries";
import { getShopSettings } from "@/features/settings/lib/shop-settings";
import { formatPriceCompact } from "@/lib/format";
import { pageSeo } from "@/lib/seo";

const HOME_TITLE = "Suplementy diety, zioła i zdrowa żywność – sklep Well Botany";

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  ...pageSeo("/"),
};

// Banners open/close on their dates without an admin edit
export const revalidate = 3600;

// Gifts move back down among the other blocks after Christmas Eve; until then the
// banner slider replaces the hero
const GIFTS_ON_TOP_UNTIL = new Date("2026-12-25T00:00:00+01:00");

const maxDate = (a: Date, b: Date) => (a > b ? a : b);

export default async function HomePage() {
  const [
    {
      categories,
      tabs,
      newArrivals,
      deals,
      picks,
      campaignProducts,
      ingredientTiles,
      foodShelf,
      foodCategories,
      categoryShelves,
      productCount,
      foodCount,
    },
    banners,
    brands,
    { giftSets, builderActive },
    { tierPromo, ordersPaused },
    reviews,
  ] = await Promise.all([
    getHomepageData(),
    getHomeBanners(),
    getBrands(),
    getHomeGiftSets(),
    getShopSettings(),
    getHomeReviews(),
  ]);

  // While a campaign runs it shows the biggest reductions; "Teraz taniej" would repeat them
  const campaign = campaignToRender();
  // Cart discount said in the campaign hero when it runs over the campaign's start
  // (the server renders up to an hour early); it only takes lines not on sale
  const cartDiscount =
    campaign && !ordersPaused && isTierPromoLive(tierPromo, maxDate(new Date(), campaign.startsAt))
      ? tierPromo.tiers.map((t) => ({ percent: t.percent, from: formatPriceCompact(t.minPln) }))
      : null;
  const giftFromPln = giftSets.length > 0 ? Math.min(...giftSets.map((gs) => gs.pricePln)) : null;

  const shelf = (i: number) => {
    const s = categoryShelves[i];
    return (
      s &&
      s.products.length > 0 && (
        <FadeInView key={s.id}>
          <HomeCategoryShelf {...s} />
        </FadeInView>
      )
    );
  };

  const giftsBlock = (giftSets.length > 0 || builderActive) && (
    <FadeInView key="gifts">
      <HomeGiftSets giftSets={giftSets} builderActive={builderActive} />
    </FadeInView>
  );
  // Before Christmas the gift sets open the page, right under the three doors
  const giftsOnTop = new Date() < GIFTS_ON_TOP_UNTIL;

  // Bestsellers, then the ways in (categories, ingredients), then the niche
  // shelves, mixed with guides so product rows do not stack. Bands alternate
  // mint/plain (DESIGN.md §5)
  const rest = [
    <FadeInView key="tabs">
      <BestsellerTabs tabs={tabs} />
    </FadeInView>,
    <HomeIntro key="intro" categories={categories} headline={false} />,
    <FadeInView key="ingredients" className="grid gap-10 lg:grid-cols-2 lg:gap-12">
      <IngredientTiles tiles={ingredientTiles} />
      <BrandStrip brands={brands} />
    </FadeInView>,
    !giftsOnTop && giftsBlock,
    picks.length > 0 && (
      <FadeInView key="picks">
        <HerbalistPicks picks={picks} />
      </FadeInView>
    ),
    <FadeInView key="new">
      <HomeNewArrivals products={newArrivals} />
    </FadeInView>,
    <FadeInView key="food">
      <HomeFoodShelf products={foodShelf} categories={foodCategories} />
    </FadeInView>,
    shelf(0),
    reviews.items.length > 0 && (
      <FadeInView key="reviews">
        <HomeReviews {...reviews} />
      </FadeInView>
    ),
    <FadeInView key="help">
      <HelpAndGuides categories={categories} />
    </FadeInView>,
    shelf(1),
    shelf(2),
  ].filter(Boolean);

  // Hero, three doors, campaigns, then the deals (deals first on phones): the first screen sells
  // Before Christmas the banner slider (the gift banner first) opens the page instead
  // of the hero; the hero's H1 stays for search engines and screen readers
  const sliderOnTop = giftsOnTop && banners.length > 0;
  const slider = (
    <section aria-label="Kampanie" className="overflow-hidden rounded-[1.75rem]">
      <HeroSlider banners={banners} />
    </section>
  );

  return (
    <>
      {sliderOnTop ? (
        <>
          <h1 className="sr-only">Suplementy diety, zioła i zdrowa żywność</h1>
          <HomeBand className="pt-4 md:pt-6">{slider}</HomeBand>
        </>
      ) : (
        <HomeHero
          productCount={productCount}
          hasDeals={!campaign && deals.length > 0}
          campaign={campaign}
          cartDiscount={cartDiscount}
        />
      )}
      <HomeBand className="pt-5 md:pt-8">
        <HomeEntryTiles
          supplementsCount={productCount - foodCount}
          foodCount={foodCount}
          giftFromPln={giftFromPln}
        />
      </HomeBand>
      {giftsOnTop && giftsBlock && <HomeBand className="pt-8 md:pt-12">{giftsBlock}</HomeBand>}
      {/* Phones: products before the banner slider, which repeats the hero */}
      <div className="flex flex-col">
        {banners.length > 0 && !sliderOnTop && (
          <div className="max-md:order-2">
            <HomeBand className="pt-8">{slider}</HomeBand>
          </div>
        )}
        <div className="max-md:order-1">
          <HomeBand className="pt-8 md:pt-12">
            {campaign ? (
              <HomeCampaign campaign={campaign} products={campaignProducts} />
            ) : (
              <HomeDeals products={deals} />
            )}
          </HomeBand>
        </div>
      </div>
      <HomeBand className="pt-6 pb-8 md:pt-8 md:pb-14">
        <TrustStrip slim />
      </HomeBand>
      {rest.map((node, i) => (
        <HomeBand
          key={(node as React.ReactElement).key}
          tone={i % 2 === 0 ? "plain" : "mint"}
          className="py-8 md:py-14"
        >
          {node}
        </HomeBand>
      ))}
      <HideIfSubscribed>
        <HomeBand className="pt-8 md:pt-14">
          <FadeInView>
            <NewsletterSection />
          </FadeInView>
        </HomeBand>
      </HideIfSubscribed>
      <HomeBand className="py-8 md:py-14">
        <HomeAbout />
      </HomeBand>
    </>
  );
}
