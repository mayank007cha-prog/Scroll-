# Mayank — portfolio

A static, single-page portfolio. There is no build step: open `index.html`, or serve the folder:

```bash
cd portfolio && python3 -m http.server 8000
```

Then visit http://localhost:8000.

## How it's put together

| File | What it holds |
| --- | --- |
| `index.html` | All the content, section by section |
| `css/style.css` | Design tokens at the top (colours, fonts, type scale), then one block per section |
| `js/main.js` | One scroll loop driving every animation |
| `assets/img/` | Your sticker photo and the parallelogram shard, both from the Figma file |
| `assets/fonts/` | Self-hosted fonts and their licences (all SIL OFL) |

The design language (thin serif headlines, small tracked sans labels, blur-in words, the tilted word drum, stacking cards, pinned card track, sticky testimonials, 3D tool ring, outlined CTA box) follows liminalrecruitment.com. Colours and the first three folds follow the Figma frame *Desktop / 01 First fold*.

## The cuboid hero

The first fold is an invisible cuboid. Only the text on two of its faces is drawn:

- **Front face:** MAYANK
- **Bottom face:** the tagline

As you scroll, the cuboid turns 90° around its long axis. MAYANK tips up and away and the tagline rolls up into the front, without the cuboid moving. To tune it:

- **Face width:** `--cw` on `.cuboid-scene` in `style.css`.
- **Perspective angle:** `--ry` on `.cuboid` (`-34deg` on desktop, `-24deg` on phones).
- **Scroll distance:** the height of `.hero` (`280vh`).
- **When the turn starts and how long it takes:** `(progress - 0.1) / 0.62` in the hero module of `main.js`.

The text on each face resizes itself to fill the face width, so you can change the words freely.

## Things to replace

- **Selected work:** four placeholder project cards.
- **Kind words:** three placeholder quotes. Use only real quotes from real people.
- **Tools ring:** the tool list is a guess, so edit it to match what you use.
- **Contact and footer:** `your@email.com`, and the LinkedIn, Behance, Dribbble, Instagram and Résumé links (all `#` for now).
- **Approach cards:** starting copy written from your Figma description. Rewrite it in your own voice.

## Fonts

| Role | Font | Why |
| --- | --- | --- |
| MAYANK | Anton | Closest free match to the condensed lettering in the Figma |
| Tagline | Instrument Serif | Matches the tagline serif in the Figma |
| Headlines and copy | Newsreader | Free stand-in for liminal's Denton |
| Labels and small text | Libre Franklin | The sans liminal itself uses |

If you hold a Denton licence, add its `@font-face` and put `"Denton"` first in `--font-serif`.

## Accessibility

- With *reduce motion* switched on, nothing moves with scroll. The two hero faces stack flat, the drum becomes a plain list and the ring becomes a grid.
- The header switches between mint and ink to match the section under it.
