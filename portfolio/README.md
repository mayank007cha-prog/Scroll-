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
| `js/main.js` | Smooth wheel scrolling and one animation loop that drives every section |
| `assets/img/` | Photos, the DigiMantra logo and the film-reel pictures |
| `assets/fonts/` | Self-hosted fonts and their licences (all SIL OFL) |

The spacing and scroll feel follow liminalrecruitment.com. Colours, the order of the folds, the journey's card layout and its type follow the Figma file.

## The flow

The first three folds are one continuous camera shot. A single 3D camera in `main.js` films the words (as CSS 3D) and the rope (on a canvas), so both share the same perspective.

1. **Hero.** Only the words are shown, written on the faces of an invisible cuboid that is seen at an angle. MAYANK sits on the front face. On scroll the cuboid turns, MAYANK tips up and away, and the tagline comes up from below.
2. **The rope comes in.** A rope of many thin strings comes from the back left, along the cuboid's long axis and in the same perspective as the words. It passes behind the tagline, going soft and out of focus there, and the tagline's two lines ease apart as it crosses, so the rope ends up running through a clear gap between them. The camera eases back a little.
3. **Square on.** The camera swings round until it faces the words and the rope square on. The rope is now one straight line running left to right behind the tagline. It never turns.
4. **The pan.** The rope's head waits while the camera moves on to where the journey starts. The words slide away to the left and fade, until only the tip of the rope is left at the screen's left edge, where the first card begins.
5. **Journey.** The cards are laid out as in the Figma: a checkerboard, mint, teal and lavender above the line and sand and blue below it, with the black between them left empty. The rope runs on to the right between the two rows as a fine cable of twelve strings that wind loosely round each other and keep slowly turning. It is a soft pastel gradient (mint, teal, blue, lavender, sand), with a faint glow, and its colour never matches the card beside it. Once it is long enough to cross the screen, its tail fades towards the back. Each card assembles from small square particles as the rope reaches it. The photo or drawing comes in as its side lands, the words once theirs has, and last a fine paper grain settles into the card's colour. The camera's angle drifts a few degrees as it moves, so the cards are seen in perspective, and small particles float at every depth in the space behind them. The two photos stand on the rope. The drawings keep moving quietly: the dashed outlines creep along, the keyframe dot travels its path, the toggle flips, and the UI/UX window floats off its shadow. The photos stay still. On a phone, one card fills the width, and the rope's head runs just off the right edge so each card has formed by the time it reaches the middle.
6. **The end of the journey.** The camera eases to a stop as the rope reaches its last stretch, and the lavender DigiMantra card stays on screen, fully formed and readable, for a moment of scrolling. Then the rope bends down in a wide, soft curve, the camera comes a little closer with the curve near the middle of the screen, and the rope runs on down out of the bottom of it. Nothing vanishes: the page simply moves on down.
7. **Case studies.** The rope carries straight on into this section: it comes in at the top centre exactly where it left the screen above, string for string and colour for colour, so it reads as one line. Where the two meet they overlap by a few pixels and cross-fade, so there is no seam at any screen density. It curves straight away into one smooth sweep off past the right edge above "Some of my recent work", with no long straight drop. As the title comes in, the camera seems to draw back: the wire settles behind, finer and fainter, and stays there while the cards scroll up over it one after another.
8. **Film reel.** The background fades to mint through an eased, grained blend. Five photos sit on a negative film reel that rolls as you scroll, tilted to the left, with its top and bottom dissolving into the background. Each frame develops from negative to colour as it reaches the front, and its caption rolls in beside it.
9. **Statement.** "My mind never switches off…", set large across the screen, blurs in one word at a time. Then the mint fades back to black, the same eased, grained way.
10. **Concepts.** On black, three tall interaction-concept cards slide in one at a time as you scroll. The next card waits at the right edge, dimmed. Each card holds an empty phone screen. On hover, a card fills with its pastel (mint, sand or blue) and its text turns dark.
11. **Contact** fills one screen: a short line, "Let’s talk." and three buttons. Then a footer with MAYANK, which rotates into place the same way as the hero.

## Things to replace

- **Film reel photos:** replace `assets/img/reel/01.jpg` to `05.jpg` with your own pictures (3:2 landscape, about 1200×800). Photos 1 and 3 currently use your sticker and DigiMantra photos. Photos 2, 4 and 5 are plain placeholders.
- **Film reel captions:** the five `.reel__cap` blocks in `index.html` ("Add a line about Photo one…").
- **Case studies:** the three `.case` cards. Each has a coloured cover (swap in an image), a title, a short line, and a `href="#"` link to point at your case study.
- **Concept cards:** each has an empty phone screen (`.phone__screen`) for a recording or picture of the interaction. Cards 2 and 3 have placeholder text; card 1 uses the Spotify floating-disc copy from the Figma. The hover colour is `--tone` on each `.concept`.
- **Contact:** `your@email.com` on the Email me button, plus the LinkedIn and Résumé links (both `#` for now).

## Tuning

Most of the story's numbers live in `measure()` inside `story()` in `main.js`. Distances are in CSS px, and scroll stages are in screen heights (`H`).

| What | Where |
| --- | --- |
| Size of the hero words | `--cw` on `.hero` in `style.css` |
| The opening camera angle | `yaw0` and `pitch0` in `story.measure` |
| The camera's pull-back as the rope comes in | `M.P1` (distance) |
| How far the tagline's lines part for the rope | `M.part` (in em; the second line moves 1.3 times as far, and phones get more so the gap clears the rope) |
| Scroll stages | `M.rot0`/`M.rot1` (the turn of the words), `M.k0` (rope in), `M.k1`/`M.k2` (camera swings to square on), `M.k3` (the camera reaches the journey; the rope runs on from here), then `M.z0`–`M.end` (the close-up at the end) |
| Where the rope's head is at each stage | `z1`, `z2` and `zA`, next to the scroll stages |
| Where the journey starts | `M.xJ` (the first card's left edge, measured from the words) |
| Where the Journey link lands | `M.jAt` |
| How fast the rope travels along the journey | `M.v` (world px per px of scroll) |
| Where the rope's head sits on screen | `M.lead` while the words turn (0.38 of the width right of centre; 0.62 on phones), then `hp` in `measure` along the journey (0.84 of the width; 1.12 on phones, just off the edge) |
| The camera's drift along the journey | `M.swayYaw`, `M.swayPitch` (how many degrees either way) and `M.swayP` (over how far) |
| The pause on the last card | `M.stopR` (how gently the camera stops at the turn), `M.sRead` (where the last card has fully formed); `M.z0` waits for both, then a further reading pause (0.42 of a screen; 0.5 on phones) |
| The close-up at the end | `M.kEnd` (how much closer), `M.yEnd` (where the turn sits), and the scroll points `M.z0`, `M.zt` and `M.z1` |
| How the cards assemble | `M.L` (flight), `M.J` (scatter), `M.Yk` (lag away from the rope) and `M.ahead` (how far ahead of the rope the particles start); particle size `cs` in the `cells.configure` call |
| Rope thickness | `M.rHero` (through the words) and `M.rLine` (the cable along the journey); number of loose strings through the words is `N` in `createRope` |
| The cable | `CABLE`: `TWIST` (how tightly the strings wind), `TURN` (how fast they keep turning), `TIERS` (width and opacity of the three weights of line). The rope and the wire over the work share it |
| The rope's colours and glow | `PASTEL` (the colours in turn), `GLOW` (width and opacity of the glow), `M.palStep` (how far one colour runs), `alphaFor` (the fade towards the tail) |
| The turn down after the last card | `M.R2` (radius; larger is softer) and `M.zRun` (where it turns) |
| The join between the rope and the wire over the work | `SEAM` in `main.js` (how many px they overlap and cross-fade); `--seam` on `.cases__wire` must match it |
| The particles behind the cards | the `dust.configure` call: `n` (how many) and `depth` |
| The out-of-focus glow behind the words | `SOFT` in `createRope` |
| Card size | `--card-w` and `--card-h` in the tokens at the top of `style.css`; the layout inside a card follows the card's width (`cqw`) |
| The grain | `--grain` in the tokens at the top of `style.css`: one noise for every pastel and gradient (the journey cards, the black/mint blends, the reel and statement, the case covers and the concept cards on hover). It is the top background layer with `background-blend-mode: overlay`. `--grain-mint` is the same noise already blended into the mint, for the tall mint sections, where it is cheaper to paint; change both together |
| The drawings' loops | `march`, `float`, `edit` and `sun` keyframes after the drawings in `style.css` |
| Concept card size | `--card-w`, `--card-h` on `.concepts` |
| The wire behind the case studies | `caseWire()` in `main.js`: its path is in `measure`; how far and how quickly it settles back is `settle` and `back` in `read` |
| Case card size | `width` on `.cases__list` (`min(960px, 70vw)`; full width on phones) |
| The black/mint blends | `.fade--to-mint` and `.fade--to-ink` in `style.css`; their stops are worked out in OKLab with an ease at both ends |
| Scroll length of the reel and concepts | `height` on `html.motion .reel` and `html.motion .concepts` |
| Smooth-scroll weight | `approach(current, target, 0.1, …)` in the `smooth` module (smaller is floatier) |

Smooth wheel scrolling is turned off on touch devices, which keep their own native scrolling.

## Type

A modern sans and a mono, as in the Figma: Figtree for everything you read, and Geist Mono, small and uppercase, for navigation and labels. There are no italics anywhere; emphasis is bold. The weights are kept to a few: light (300) for the lines that lead in, as in the Figma, regular (400) for copy, and semibold (600) or bold (700) for the key words and statements. The first fold and the footer keep their own faces: MAYANK and the M are in Anton, and the tagline is in Newsreader. The families and one scale are set as tokens at the top of `style.css`; phones step a few sizes down.

| Token | Size (desktop) | Used for |
| --- | --- | --- |
| `--fs-hero` | up to 200px | “Let’s talk.” |
| `--fs-1` | 64px | Statements: “Some of my recent work” |
| `--fs-2` | 26–38px | Case-study titles |
| `--fs-3` | 19–24px | Buttons, concept titles |
| `--fs-4` | 16–19px | Copy |
| `--fs-5` | 15px | Notes and captions |
| `--fs-label` | 12px | Navigation (Geist Mono, uppercase) |

The journey cards size their type from the card's own width, as in the Figma (a 42px title on an 800px card): the lead-in light, the key words bold, tracked in by 3.5%.

| Role | Font |
| --- | --- |
| MAYANK (hero and footer), the M mark | Anton |
| The tagline in the first fold | Newsreader |
| Headlines, card titles, copy, buttons | Figtree (variable, 300–900) |
| Navigation, labels, notes | Geist Mono |

## Accessibility

- With *reduce motion* turned on, nothing moves with scroll. The hero words stack flat above the journey, the journey becomes a grid of cards, the reel becomes a plain list, and the concept cards stack.
- The header uses a difference blend, so it stays readable over black, pastel and mint sections.
- The rope, the particles and the dust are decorative and hidden from screen readers. The cloned reel rows are hidden from screen readers too.
