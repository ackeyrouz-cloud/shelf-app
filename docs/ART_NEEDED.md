# Art needed

Placeholders in the redesign that should become real art before launch.

## App icon and splash (Oat & Tomato)

New app icon and splash artwork in the Oat & Tomato palette, then a native
rebuild (`npx expo prebuild` / a new dev build; the icon and splash are baked
into the binary). The current icon.png, adaptive-icon.png and splash.png are
the old herb-green art.

- Palette: oat #F7F2EA, charcoal-brown ink #26211C, cast-iron dark #1A1613,
  harvest gradient #FFC46B → #FF9A57 → #FF7A59. No red, no macro colors.
- icon.png 1024×1024, no transparency, no rounded corners (iOS masks it).
- adaptive-icon.png 1024×1024 foreground on transparent, inside the central
  ~66% safe zone; background color already set to #1A1613 in app.json.
- splash.png centered mark, about 428 pt wide (app.json `imageWidth`), on
  #1A1613 (the splash background in app.json).
- Generate from one vector source with a script (e.g. sharp) so the three
  stay in sync.

## Recipe card dish tiles (Recipes, card → detail)

Each recipe card has a 56×56 rounded tile (radius 16) on the left. Today it is
a soft tint of the dish's main-ingredient color with a simple line icon. Replace
with one of:

- **Real food photos**: square crop, 112×112 @2x / 168×168 @3x minimum, one
  dish centered on a neutral background, consistent warm lighting. Needs a
  source per generated recipe (stock licence or an image-generation pipeline
  on the server), so it is a product decision, not just art.
- **Illustrations**: a small set of flat food illustrations keyed by main
  ingredient (chicken, egg, tomato, pasta, rice, beans, greens, fish, beef,
  tofu, fruit, bread…), drawn in the harvest palette on transparent
  background, ~40 shapes to cover most recipes. Works offline and stays on
  brand.

The same image grows into the recipe detail header during the card → detail
transition (hero #3), so it also needs a larger 390-wide version (or must
scale cleanly if vector).

## Line icons used as stand-ins

The mockup's dish icons (lemon, skillet, pasta bowl) are hand-drawn
placeholders. If illustrations aren't commissioned, replace them with a
consistent line-icon set at 1.6 px stroke on a 24 px grid.

## Empty states

Shelf (empty pantry) and Recipes (no results) currently use a Feather icon.
A small illustration for each would carry the brand at those moments.
