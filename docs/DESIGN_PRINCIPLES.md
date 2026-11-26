# Shelf — design principles: best of websites + apps

`docs/DESIGN_PRINCIPLES.md` didn't exist in the repo before this — there was
nothing to refine, so this is the first version, written fresh from the
research below.

**Research method note:** this version replaces the first pass, which used
WebFetch (HTML-only, no JS/WebGL execution) before Playwright's browser tools
were loaded. Re-done after a restart with real Playwright — each site was
actually opened, scrolled, and in a couple of cases clicked through, with
screenshots taken at each step and `window`/script checks run to confirm what's
actually loaded (not guessed from HTML). Two couldn't be fully explored:
getty.edu's tracing-the-line site 404s under every reasonable URL guess (not
chasing it further rather than fabricate a URL), and santionispirits.com's
content sits behind a literal "are you of legal age" Yes/No gate that Claude
Code's own auto-mode classifier declined to click through — the splash/gate
screens themselves were still captured.

**Hard rule, every screen below is designed against it:** spectacle only at
genuine key moments (reveals, celebrations, first-runs). The *core* action on
every screen — log a meal, check off an item, pick a training day — stays at
or under 2 taps. A technique that adds a third tap to a daily action is
disqualified, no matter how good it looks.

---

## Site technique notes (techniques only — nothing here is a visual/brand reference)

| Site | Category | Technique actually observed |
|---|---|---|
| oryzo.ai | Product brand (studio: Lusion) | 6 real WebGL canvases, not CSS tricks. The SAME 3D hero object (a cork coaster) persists across scroll sections — re-staged and re-lit per section (warm desk scene → floating on pure black) rather than cut to a new asset. Lesson: one tracked 3D hero object carried through multiple "scenes" reads as more premium than a new asset per section |
| sloshseltzer.com | Beverage/party brand | A real-time 3D can render (reflective pull-tab, proper material shading) composited WITH a flat 2D sticker/illustration layer on top (blobs, sparkles, cartoon eyes) — confirmed via the page's own instructions: "click the tab of the can to open it, then scroll." A literal gesture-gated entry into the scroll story, not just a scroll hint |
| santionispirits.com | Spirits brand | Dramatic high-contrast black & white, bold condensed display serif, a literal "ARE YOU OF LEGAL AGE?" Yes/No gate (not a soft disclaimer) with a fine-line religious/stained-glass icon as the sole illustration. Confidence from negative space and typographic scale, not density. (Content behind the gate wasn't explored — see research method note) |
| ponpon-mania.com | Digital comic/webtoon | The LOADING screen is a character moment (a flat-illustration mascot face with a thin progress line), not a blank spinner. The hero itself is a die-cut/masked silhouette shape (cloud-like outline, not a rectangle) with bold cel-shaded characters and a rotating circular badge. Lesson: even the "boring" states (loading) can carry brand personality |
| brand.dropbox.com | Brand guideline site | A persistent visible grid overlay that isn't decorative — flat color blocks and section labels (the Dropbox glyph, "Imagery" label) snap precisely into real grid cells as you scroll. The grid is the layout system, shown, not hidden |
| landonorris.com | Athlete personal site | Built on Webflow. Hero: a huge unconventional portrait crop with a torn/split visor-overlay collage and a topographic-line background texture. Scrolling reveals a giant horizontal MARQUEE of repeating bold text with an animated neon signature-stroke (SVG line-draw) crossing over it, with a photo window embedded inside the signature's own bounding shape |
| getty.edu/tracingart | Museum scrollytelling | Not reachable — every reasonable URL guess 404s (tried 3 across two research passes). Not fabricating a URL to force a result; if you have the exact link, share it and this row gets a real pass |
| shopify.com/editions | Product announcement | Hero: a golden-ratio/Fibonacci spiral construction-line overlay on pure black — restrained, almost no elements, clever wordplay ("The Ren*ai*ssance Edition," AI styled into "Renaissance"). Scrolling in: a classical painting rendered through an edge-detection/line-extraction effect, dissolving into a particle starfield with a bright "light burst" around one figure — a literal visual metaphor for the edition's theme. A **persistent left-rail chapter list with Roman-numeral position markers** stays pinned through every section, and each new section opens with one giant bold word filling most of the viewport |
| animejs.com | Animation library docs | The hero isn't a description of the library, it's a live, real-time generative canvas demo (a glowing circular UI with animated radial segments and dot-trails) — the product demonstrates itself instead of being described. This is the literal vocabulary (timeline, stagger, spring, SVG path draw) the Reanimated/Skia work this session already uses |
| floema.com | Sustainable furniture/storage brand | Correction from the first pass: this is a real furniture brand, not the well-known three.js storefront template I'd assumed from memory. Hero: a scattered, asymmetric photo-tile collage (dozens of small product photos at irregular sizes/positions, corkboard-style) behind a centered plain-language statement headline. A worthwhile technique on its own (scattered collage + centered statement), just not the WebGL 3D-kitchen precedent the earlier guess claimed — for that, Lusion's work on oryzo.ai (above) is the better real reference for carrying one 3D object through a scroll story |

---

## Per-screen plan: website technique + app pattern + exact interaction

| Screen | Website technique | App pattern | Exact interaction to build | Why it helps |
|---|---|---|---|---|
| **Onboarding** | Shopify Editions' one-giant-word section openers + Dropbox's principle→spec drill-down | Headspace (one friendly question per screen, no pressure) + Duolingo (a mascot/character reacting) | Already one-question-per-screen (built this session: Goal→Sex→Age→Height→Weight→Activity→Diet→Training). Add: a single illustrated beat per screen (not a mascot yet — a simple Lottie-free Reanimated shape that reacts to the answer, e.g. the calorie-ring silhouette "filling in" a notch each screen) so progress *feels* cumulative, not just a progress bar | Speed (still 1 tap/screen) + delight (every screen rewards answering, nobody abandons a flow that visibly builds toward something) |
| **Profile (hero ring)** | animejs's spring/stagger vocabulary | Apple Fitness (rings as the single source of truth) + Oura (one calm daily score, not a dashboard of everything at once) | Already built (hero moment #1): Skia gradient ring, liquid fill, particle burst on target hit | Clarity (one glanceable number) + habit (the burst is the Duolingo-style "streak" reward moment, tied to a real achievement not a gimmick) |
| **Shelf / photo scan** | oryzo's staged, one-thing-at-a-time disclosure (confirmed: sections reveal sequentially, never two ideas competing in one viewport) | Cal AI (photo→result in seconds, no friction) | Hero moment #2 (built this session): each detected ingredient "drops" onto the shelf with spring physics, staggered 70ms apart, landing with a bounce | Speed perception — a staggered reveal of several items *feels* faster than an instant dump, because the eye can track completion |
| **Recipes (list + detail)** | oryzo.ai's persistent object (the SAME tracked element re-staged across scenes, confirmed — not cut to a new asset) | MyFitnessPal (fast scanning) + Airbnb (tactile card→detail transitions) | Hero moment #3 (next, after #2): calm Skia "cooking" loader while generating, then a hand-built fake shared-element transition (card expands in place into the detail view — position/size tween, not a hard cut) | Clarity during a real wait (the loader sets honest expectation) + delight on arrival (the card *becoming* the detail reads as one continuous object, not two screens — exactly oryzo's trick, just 2D) |
| **Logging (search/barcode/voice/photo/manual)** | Deliberately none of the 10 — this is the one screen website inspiration shouldn't touch | MyFitnessPal (this is the single most-repeated action in the whole app — it must stay the fastest flow in Shelf) | No new spectacle here on purpose — confirm every entry point stays ≤2 taps to a saved log, add only a subtle success haptic + toast (already mostly in place) | This is the rule in action: the screen used most often gets the *least* decoration, not the most |
| **Meal plan + shopping list** | Dropbox's drill-down (plan → list is a "spec" of the plan) | MyFitnessPal (plan once, execute all week) | Checking off a shopping item gets a satisfying strike-through + item slides out (cheap Reanimated layout animation), not new to build from scratch — verify it already feels this good | Habit — small satisfying checkmarks are what make a recurring chore (grocery shopping) feel lighter |
| **Training** | animejs's rubber-band/spring vocabulary | Liftoff (gamified, physical-feeling controls) + Strava (effort visualized, not just logged) | Hero moment #4: week strip + intensity slider already spring-driven; add the ring-morph (today's target visibly flexes when intensity changes) | Clarity — seeing the macro target move *as you choose* intensity teaches the relationship, rather than requiring a separate explanation |
| **Streaks** (existing, on Profile) | — | Duolingo (the one pattern Duolingo owns outright: loss aversion + celebration, never guilt) | Already a flame + day-count pill. Add (small, cheap): a one-time bigger celebration at 7/30/100-day milestones only — not every day, so it stays special | Habit — milestone-only celebration avoids "streak fatigue" from over-celebrating every single day |
| **Weekly recap** (doesn't exist yet) | — | Strava + Spotify Wrapped (shareable, personal, a few big numbers, not a dashboard) | **New feature** — see "Next" list below, not started | Delight + light viral loop (a recap people want to screenshot) |
| **Settings** | Dropbox's drill-down structure (principle → specific toggle), not its bold color system — that part doesn't belong here | — (no app precedent needed — settings should be the *least* animated screen in the app) | No spectacle here by design. Confirm every toggle still gives instant visual + haptic feedback (small, not a hero moment) | Trust — a settings screen that doesn't try to delight you is itself a (correct) design choice |

**Color-coherence note (Clofit):** already the house style across Shelf — macro
colors stay dots/bars/rings only, never literal text color (established
earlier this session's AA-contrast pass). No new work implied here; just
confirming the existing rule holds as new screens are built.

---

## "Next" — extra hero-moment ideas, NOT yet approved for the build order

Ranked by impact vs. effort. **Ask before adding any of these to the queue** —
none of these are started.

| # | Idea | Impact | Effort | Notes |
|---|---|---|---|---|
| 1 | Milestone-only streak celebration (7/30/100 days) | High | Low | Small addition to existing streak code — mostly a threshold check + reusing the Skia particle burst already built for hero moment #1 |
| 2 | Onboarding illustrated progress beat (ring silhouette fills per screen) | Medium-High | Low-Medium | Reuses Skia ring code from hero moment #1, just a simplified/static per-step variant |
| 3 | Shared-element recipe card→detail transition (hand-built fake, per the earlier agreement) | High | Medium | Part of hero moment #3, already in the build order — listed here only for ranking context |
| 4 | Weekly recap (Spotify Wrapped-style) | High | High | A genuinely new feature: needs a data-aggregation query (week's totals, best streak day, most-cooked recipe), a dedicated share-card screen, and an export-to-image path. Real scope, not a polish pass |
| 5 | "What's new" sheet (from the earlier build-order list) | Low-Medium | Low | Useful once there's actually a backlog of shipped changes to announce — premature before TestFlight |
| 6 | Scroll-linked collapsing header (Recipes) | Medium | Medium | Deferred from the earlier grilling round on purpose — still not built |
| 7 | Parallax on hero cards (Profile, Training) | Low-Medium | Low | Same — still deferred |

None of these are in progress. Tell me which (if any) to queue, and where.
