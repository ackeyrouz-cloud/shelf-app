---
name: shelf-design
description: Shelf's visual and motion rules. Use before designing, mocking up or changing any screen or animation.
---
Source of truth: `docs/DESIGN_PRINCIPLES.md`; tokens in `app/theme/`.

- Spacing on an 8-pt grid (4 only inside a component).
- At most 3 text sizes per screen. Manrope 800 for headlines and numbers; calm small labels.
- Cream/white + ink. The harvest gradient on one primary action or hero element per screen.
- Macro colors: dots, bars and rings only, never text. AA contrast in light and dark.
- Whitespace and soft depth over boxes and hard outlines.
- Spectacle only at hero moments (ring, shelf drop, recipe card to detail, milestones). Daily actions at most 2 taps.
- Motion: use `SPRING`, `DURATION`, `STAGGER_MS` from `app/theme/motion`; no new
  inline spring configs. Respect Reduce Motion.
- Skia doesn't run on web: check on the simulator or a phone.
