# Art needed

Placeholders in the redesign that should become real art before launch.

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
