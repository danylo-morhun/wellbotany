-- Uploads used to be stored with a Cloudinary transformation baked in
-- (".../image/upload/f_auto,q_auto/v123/x.jpg"). Next's image optimizer now
-- resizes the original, so the baked step would only cost a transformation
-- credit and compress twice. Data only: drops the segments before /v<version>/.

UPDATE "ProductImage" SET "url" = regexp_replace("url", '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+(v[0-9]+/)', '/image/upload/\1')
WHERE "url" ~ '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+v[0-9]+/';

UPDATE "HomeBanner" SET "imageDesktopUrl" = regexp_replace("imageDesktopUrl", '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+(v[0-9]+/)', '/image/upload/\1')
WHERE "imageDesktopUrl" ~ '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+v[0-9]+/';

UPDATE "HomeBanner" SET "imageMobileUrl" = regexp_replace("imageMobileUrl", '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+(v[0-9]+/)', '/image/upload/\1')
WHERE "imageMobileUrl" ~ '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+v[0-9]+/';

UPDATE "Post" SET "coverImage" = regexp_replace("coverImage", '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+(v[0-9]+/)', '/image/upload/\1')
WHERE "coverImage" ~ '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+v[0-9]+/';

UPDATE "Brand" SET "logo" = regexp_replace("logo", '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+(v[0-9]+/)', '/image/upload/\1')
WHERE "logo" ~ '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+v[0-9]+/';

UPDATE "GiftSet" SET "imageUrl" = regexp_replace("imageUrl", '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+(v[0-9]+/)', '/image/upload/\1')
WHERE "imageUrl" ~ '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+v[0-9]+/';

UPDATE "GiftPackaging" SET "imageUrl" = regexp_replace("imageUrl", '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+(v[0-9]+/)', '/image/upload/\1')
WHERE "imageUrl" ~ '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+v[0-9]+/';

UPDATE "Recipe" SET "images" = ARRAY(
  SELECT regexp_replace(u, '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+(v[0-9]+/)', '/image/upload/\1')
  FROM unnest("images") WITH ORDINALITY AS t(u, i) ORDER BY i
)
WHERE array_to_string("images", ' ') ~ '/image/upload/(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*/)+v[0-9]+/';
