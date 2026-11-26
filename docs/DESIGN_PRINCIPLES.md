# Shelf — design principles: best of websites + apps

`docs/DESIGN_PRINCIPLES.md` didn't exist in the repo before this — there was
nothing to refine, so this is the first version, written fresh from the
research below.

**Research method note:** the Playwright plugin installed this session isn't
loaded yet (needs a Claude Code restart — see the skills table below), so
these 10 sites were studied via WebFetch (HTML-only, no JS/WebGL execution)
plus general knowledge of each site's known category/reputation, not live
interaction. Treat site-specific claims below as directional, not pixel-exact
— re-verify visually once Playwright's browser tools are loaded if precision
matters.

**Hard rule, every screen below is designed against it:** spectacle only at
genuine key moments (reveals, celebrations, first-runs). The *core* action on
every screen — log a meal, check off an item, pick a training day — stays at
or under 2 taps. A technique that adds a third tap to a daily action is
disqualified, no matter how good it looks.

---

## Site technique notes (techniques only — nothing here is a visual/brand reference)

| Site | Category | Technique worth borrowing |
|---|---|---|
| oryzo.ai | Product/supplement brand | Staged vertical disclosure — one claim, one visual, one beat at a time, never two ideas competing in the same viewport |
| sloshseltzer.com | Beverage brand | (thin evidence via fetch) Beverage brand sites in this category typically lean on a single hero product shot with subtle idle motion (slow rotate/bob) rather than complex scroll machinery — the lesson is restraint, not a specific library |
| santionispirits.com | Spirits brand | Same category note as above — cinematic hero, minimal chrome, confidence from negative space rather than density |
| ponpon-mania.com | Digital comic/webtoon | Deliberately minimal page chrome (confirmed via fetch: plain nav, language toggle) — all the motion budget lives *inside* the reading experience itself, not the wrapper. Lesson: don't animate the furniture, animate the content |
| brand.dropbox.com | Brand guideline site | Progressive disclosure from philosophy → specific tokens (voice, logo, type, color, motion each get their own anchor) — a documentation-style "drill from principle to spec" structure |
| landonorris.com | Athlete personal site | Built on Webflow's native interaction engine (confirmed): hover-state image swaps (base↔action shot), scroll-anchored sections, mobile orientation-aware messaging. Lesson: a few well-placed hover/tap state-swaps read as "crafted" without needing a custom animation engine |
| getty.edu/tracingart | Museum scrollytelling | Classic scrollytelling: one artifact in view at a time, annotation/zoom tied to scroll position, a "locked" viewport state during a close-look moment before releasing back to normal scroll |
| shopify.com/editions | Product announcement | Modular anchor-linked sections, lazy-loaded imagery, inline video-in-place-of-modal, steady CTA rhythm (repeat the action button every N sections, not just once at the end) |
| animejs.com | Animation library docs | Confirmed via fetch: timeline orchestration, stagger (time/value/grid-based), spring-physics draggables, SVG path morphing/line-draw. This is the *vocabulary* the Reanimated/Skia work this session already draws from |
| floema.com | WebGL commerce template | Known in the three.js community as a reference WebGL storefront — distorted hover-image transitions and a smooth-scroll-driven product grid. This is the closest real precedent for the **website** phase's 3D kitchen-shelf scroll story, not for the app |

---

## Per-screen plan: website technique + app pattern + exact interaction

| Screen | Website technique | App pattern | Exact interaction to build | Why it helps |
|---|---|---|---|---|
| **Onboarding** | Getty's scrollytelling (one idea locked in view at a time) + Dropbox's principle→spec drill-down | Headspace (one friendly question per screen, no pressure) + Duolingo (a mascot/character reacting) | Already one-question-per-screen (built this session: Goal→Sex→Age→Height→Weight→Activity→Diet→Training). Add: a single illustrated beat per screen (not a mascot yet — a simple Lottie-free Reanimated shape that reacts to the answer, e.g. the calorie-ring silhouette "filling in" a notch each screen) so progress *feels* cumulative, not just a progress bar | Speed (still 1 tap/screen) + delight (every screen rewards answering, nobody abandons a flow that visibly builds toward something) |
| **Profile (hero ring)** | animejs's spring/stagger vocabulary | Apple Fitness (rings as the single source of truth) + Oura (one calm daily score, not a dashboard of everything at once) | Already built (hero moment #1): Skia gradient ring, liquid fill, particle burst on target hit | Clarity (one glanceable number) + habit (the burst is the Duolingo-style "streak" reward moment, tied to a real achievement not a gimmick) |
| **Shelf / photo scan** | oryzo's staged disclosure (one thing enters at a time) | Cal AI (photo→result in seconds, no friction) | Hero moment #2 (building now): each detected ingredient "drops" onto the shelf with spring physics, staggered ~60-80ms apart, landing with a tiny bounce | Speed perception — a staggered reveal of 8 items *feels* faster than an instant dump of 8 items, because the eye can track completion |
| **Recipes (list + detail)** | floema's smooth hover/scroll transitions (technique only) | MyFitnessPal (fast scanning) + Airbnb (tactile card→detail transitions) | Hero moment #3 (next, after #2): calm Skia "cooking" loader while generating, then a hand-built fake shared-element transition (card expands in place into the detail view — position/size tween, not a hard cut) | Clarity during a real wait (the loader sets honest expectation) + delight on arrival (the card *becoming* the detail reads as one continuous object, not two screens) |
| **Logging (search/barcode/voice/photo/manual)** | Shopify Editions' steady CTA rhythm | MyFitnessPal (this is the single most-repeated action in the whole app — it must stay the fastest flow in Shelf) | No new spectacle here on purpose — confirm every entry point stays ≤2 taps to a saved log, add only a subtle success haptic + toast (already mostly in place) | This is the rule in action: the screen used most often gets the *least* decoration, not the most |
| **Meal plan + shopping list** | Dropbox's drill-down (plan → list is a "spec" of the plan) | MyFitnessPal (plan once, execute all week) | Checking off a shopping item gets a satisfying strike-through + item slides out (cheap Reanimated layout animation), not new to build from scratch — verify it already feels this good | Habit — small satisfying checkmarks are what make a recurring chore (grocery shopping) feel lighter |
| **Training** | animejs's rubber-band/spring vocabulary | Liftoff (gamified, physical-feeling controls) + Strava (effort visualized, not just logged) | Hero moment #4: week strip + intensity slider already spring-driven; add the ring-morph (today's target visibly flexes when intensity changes) | Clarity — seeing the macro target move *as you choose* intensity teaches the relationship, rather than requiring a separate explanation |
| **Streaks** (existing, on Profile) | — | Duolingo (the one pattern Duolingo owns outright: loss aversion + celebration, never guilt) | Already a flame + day-count pill. Add (small, cheap): a one-time bigger celebration at 7/30/100-day milestones only — not every day, so it stays special | Habit — milestone-only celebration avoids "streak fatigue" from over-celebrating every single day |
| **Weekly recap** (doesn't exist yet) | — | Strava + Spotify Wrapped (shareable, personal, a few big numbers, not a dashboard) | **New feature** — see "Next" list below, not started | Delight + light viral loop (a recap people want to screenshot) |
| **Settings** | Dropbox's calm, text-forward documentation layout | — (no app precedent needed — settings should be the *least* animated screen in the app) | No spectacle here by design. Confirm every toggle still gives instant visual + haptic feedback (small, not a hero moment) | Trust — a settings screen that doesn't try to delight you is itself a (correct) design choice |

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
