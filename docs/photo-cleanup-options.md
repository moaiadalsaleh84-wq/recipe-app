# Cleaner photos for imported recipes: options (16 Dec 2026)

Research only. Nothing here is built or deployed; the owner decides first.

## How it works today
- The photo is the video's cover picture. The phone downloads it once, crops it (a fixed crop, slightly below the
  middle) and keeps the original.
- Gemini watches the video **only when the TikTok caption has no recipe**. Most imports never download the video.
- YouTube and Instagram videos are never downloaded.

## Options
| | a) Best frame from the video | b) Check the cover, crop the text out | c) Keep the cover |
|---|---|---|---|
| Gemini cost per import | about $0.002–0.005 (45 s video) | about $0.001 | 0 |
| Per 1,000 imports | about $2–5 | about $1 | 0 |
| Extra wait (estimate) | 10–20 s | 1–3 s | 0 |
| Works for | TikTok, when it lets us have the video | every import with a picture | all |
| Text at the top or bottom | yes | yes | no |
| Text across the food, hands | yes, if a clean frame exists | no: it can only tell us | no |

Costs: `gemini-3.5-flash-lite`, $0.30 per 1M tokens in and $2.50 out; a video is about 100–300 tokens a second plus
32 for sound. Waits are estimates, not measured, except one TikTok download from a home connection: 3 MB in 4 s.

## What makes a) harder than it sounds
- **Our server can't cut a frame out of a video.** Supabase functions get 2 s of computing time and can't run the usual
  image tools. The phone has to do it (`generateThumbnailsAsync` in expo-video), so the phone needs the video too.
- Gemini looks at 1 frame a second and answers in whole seconds, so the frame can be slightly off (blur, a hand). Fix: take
  3 frames around that moment and let Gemini pick.
- TikTok often refuses servers, and its terms appear to forbid automated downloading without permission (read in a
  summary, not checked in TikTok's own text). We already do it for captions without a recipe; a) would do it far more often.

## Recommendation: b) first, a) only when b) can't fix it, c) as the fallback
1. Every import: Gemini looks at the cover and answers: where is text, where is the dish, are there hands or faces?
2. The phone crops around the dish and leaves the text out, if the crop stays sharp (at least 360 px).
3. Text across the food: try the video for a better frame (TikTok only).
4. Anything fails: today's crop. An import never fails because of its photo.

Build 1, 2 and 4 first and try them on about 20 real links. Only build 3 if too many covers are still bad.
The phone keeps the original covers, so recipes already saved can be cleaned the same way.

Sources: [Gemini prices](https://ai.google.dev/gemini-api/docs/pricing),
[video](https://ai.google.dev/gemini-api/docs/video-understanding), [images](https://ai.google.dev/gemini-api/docs/image-understanding),
[Supabase limits](https://supabase.com/docs/guides/functions/limits), [expo-video](https://docs.expo.dev/versions/v58.0.0/sdk/video/),
[TikTok terms, summary](https://conductatlas.com/platform/tiktok/tiktok-terms-of-service/prohibition-on-scraping-and-data-extraction/).
