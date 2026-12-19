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

The first three folds and the start of the work are one continuous camera shot. A single 3D camera in `main.js` films the words (as CSS 3D), the rope (on a canvas) and a stone meteoroid (WebGL), so all of them share the same perspective.

Behind every section sits one fixed backdrop. It is black, and turns mint for the film reel and the statement and black again for the concepts: the whole screen eases from one colour to the other over about a second, as on the reference site, instead of a gradient band scrolling past. After the work, each section is set apart by an empty stretch of screen, and each colour change happens half way through one, with nothing on screen, so the next section arrives on its new colour. Wherever the page is black after the story, a sparse space shows behind everything: dust, a few soft motes of light and a handful of small turning stones at different depths, the far ones out of focus and the near ones sharp, sliding by slower the further back they are.

1. **Hero.** The words are written on the four faces of an invisible cuboid that is seen at an angle, in open space: MAYANK (with "UI/UX Designer" in small capitals under its right end), the tagline, "Functional by default, creative when needed." and "Turning complex problems into simple, meaningful experiences.". The words are flat, with the same fine grain as the cards. Each face's text is fitted into the space MAYANK takes: the third face is set left aligned, the fourth right aligned. At rest, at the top of the page, the cuboid turns from face to face by itself, always in the same order: MAYANK flips forward to "Functional by default…", which rolls back to the tagline, which flips forward to "Turning complex problems…", which rolls forward to MAYANK, and round again. Each face is held just long enough to read its words (about 2 s for MAYANK, up to 3 s for the tagline); the flips start quickly and settle slowly. Round the words floats a sparse field of small stones and dust, spread evenly across the frame. Some are far behind the words, small and out of focus. A few are between the camera and the words, larger and sharp, with faint soft motes of light. Those in front are always kept clear of the words and the menu. On scroll the cuboid turns, from whichever face it is on, round to the tagline, which comes in at its normal line spacing; back at the top it settles on the nearest face and carries on turning. Meanwhile the camera creeps in, banking slightly, and swings a little further round to the side, so the near and far stones slide past each other at different speeds and the depth of the space shows.
2. **The rope comes in.** A rope of many thin strings comes from the back left, along the cuboid's long axis and in the same perspective as the words. It passes behind the tagline, going soft and out of focus there, and comes in through the middle of the gap between the two lines. As it cuts through, the lines open round it, the upper one sliding well to the left and the lower one to the right, and settle a little smaller, with the rope running through the middle of the gap. The rope lies behind the words, so the gap is centred on where the rope appears from the camera at every moment.
3. **Square on.** The opening is one unbroken camera move, with no stops between its parts: as the rope cuts through, the camera draws back and rises, banks the other way, and swings round until it faces the words and the rope square on. The rope is now one straight line running left to right behind the tagline. It never turns.
4. **The pan.** The rope's head waits while the camera moves on to where the journey starts. The words slide away to the left and fade, the upper line first and then the lower one, until only the tip of the rope is left at the screen's left edge, where the first card begins. The stones and dust round the words are left behind and fade before the first card forms; the journey's own dust takes over.
5. **Journey.** The cards are laid out as in the Figma: a checkerboard, mint, teal and lavender above the line and sand and blue below it, with the black between them left empty. The rope runs on to the right between the two rows as a fine cable of twelve strings that wind loosely round each other and keep slowly turning. It is a soft pastel gradient (mint, teal, blue, lavender, sand), with a faint glow, and its colour never matches the card beside it. Once it is long enough to cross the screen, its tail fades towards the back. Each card assembles from small square particles as the rope reaches it. The photo or drawing comes in as its side lands, the words once theirs has, and last a fine paper grain settles into the card's colour. The camera's angle drifts a few degrees as it moves, so the cards are seen in perspective, and small particles float at every depth in the space behind them. The two photos stand on the rope. The drawings keep moving quietly: the dashed outlines creep along, the keyframe dot travels its path, the toggle flips, and the UI/UX window floats off its shadow. The photos stay still. On a phone, one card fills the width, and the rope's head runs just off the right edge so each card has formed by the time it reaches the middle.
6. **The end of the journey.** The camera eases to a stop as the rope reaches its last stretch, and the lavender DigiMantra card stays on screen, fully formed and readable, for a moment of scrolling. A rough stone meteoroid has drifted in, small and far off, at the top right, slowly turning, with a cool pastel light on its rim and the same grain as the rest of the page. Past the card the rope leaves like a falling star, with a bright head and a soft glow: it never bends, but the camera rolls so the whole timeline tilts down to the right, and the rope runs on, straight, out of the frame to the right, going out of focus. Once its head is through the edge its trail draws out after it and fades, and it is gone soon after the camera sets off. It does not carry on into the work.
7. **The flight.** The camera moves in and flies on to the right, toward the meteoroid, through the floating particles, which drift past at every depth. The meteoroid grows as you near it but stays in the back, at the top right.
8. **Case studies.** "Some of my recent work" and then the three cards come in over that same shot, out of the depth of the space: each eases forward from a little way back and tilted, as if the camera were passing it, while the meteoroid stays behind them. The camera keeps drifting slowly on until the last card has passed.
9. **Film reel.** The screen turns mint. Five photos sit on a film reel that rolls as you scroll, tilted to the left, with its top and bottom dissolving into the background. The photos are shown as they are. Each frame holds exactly six sprocket holes, so where two frames meet the strip runs on unbroken. Each caption rolls in beside its photo, at the same size on screen as the journey cards' text.
10. **Statement.** "My mind never switches off…", set large across the screen, blurs in one word at a time. Then the screen turns back to black and the statement's text turns light with it.
11. **Concepts.** On black, three tall interaction-concept cards slide in one at a time as you scroll. The next card waits at the right edge, dimmed. Each card holds a phone: a dark body with a whitish screen and no panel behind it. On hover, a card fills with its pastel (mint, sand or blue) and its text turns dark.
12. **Contact** fills one screen: a short line, "Let’s talk." and three square-cornered buttons. Then a footer with MAYANK, which rotates into place the same way as the hero.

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
| The opening camera move | `M.push` (how far it creeps in as the words turn), `M.orbit` (how far it first swings further round to the side), `M.pull` (how far it draws back as the rope cuts through), `M.crane` (how far it tilts down then), `M.bank0` and `M.bank1` (how far it banks, first one way, then the other); the move itself is the first branch of `poseAt` |
| How the faces turn at rest | in `story()`: `ORDER` (the order the faces come round in: 0 the name, 1 the tagline, 2 the third face, 3 the fourth; each turn goes forwards, except the one from the second in the order, which goes back; that is the `i === 1` in `turning()`), `HOLD` (how long each face is held: 1200 ms plus 220 ms a word, at least 2 s; the name waits 1 s more the first time) and `TURN` (how long a turn over one or two faces takes, in ms); `spinEase` is the fast start and slow settle of the flips over two faces |
| The sizes of the faces | `fitHero()` in `story()`: the third and fourth faces fill 80% of MAYANK's width at most, and no more than its height; the role's size (`0.066` of the name's) and where it sits under the name's right end. The grain on the words is `--grain-mint` |
| The space round the words | `placeSpace()` in `story()`: how many far stones, near stones, far dust, near dust and soft motes there are (the first number in each `add(…)`, phone first), their sizes and depths (in shares of the screen and of `F`), and where in the frame they go (`ZONES`, `spot`). Near things are kept clear of the words all through the move, and of the menu (`clearOf`); far ones only while the words are being read. When it fades out is `spA` and `spN` in the story's `write`. The stones are drawn once, turning, onto a sheet (`SHAPES` and `buildSprites` in `createRock()`), a row at a time when the page is idle; the far ones use a blurred copy (`blurSheet()` in `createSpace()`, how soft is the `0.03`), the near ones the sharp sheet |
| How the tagline opens for the rope | `M.part` (how far each line moves away from the rope, in em), `M.slide` (how far they slide apart sideways, as a share of the face's width), `M.shrink` (how much smaller they settle), and `cut` in the story's `write` (where along the words the rope's head opens them). The space between the lines at rest is the tagline's `line-height` in `style.css` |
| The order the tagline's lines leave in | `away1` and `away2` in the story's `write` |
| Scroll stages | `M.rot0`/`M.rot1` (the turn of the words), `M.k0` (rope in), `M.k1`/`M.k2` (camera swings to square on), `M.k3` (the camera reaches the journey; the rope runs on from here), then `M.z0` (the flight starts), `M.zW` (the work starts coming in), `M.zF` (the flight ends) and `M.end` |
| Where the rope's head is at each stage | `z1`, `z2` and `zA`, next to the scroll stages |
| Where the journey starts | `M.xJ` (the first card's left edge, measured from the words) |
| Where the Journey link lands | `M.jAt` |
| How fast the rope travels along the journey | `M.v` (world px per px of scroll) |
| Where the rope's head sits on screen | `M.lead` while the words turn (0.38 of the width right of centre; 0.62 on phones), then `hp` in `measure` along the journey (0.84 of the width; 1.12 on phones, just off the edge) |
| The camera's drift along the journey | `M.swayYaw`, `M.swayPitch` (how many degrees either way) and `M.swayP` (over how far) |
| The pause on the last card | `M.stopR` (how gently the camera stops at the turn), `M.sRead` (where the last card has fully formed); `M.z0` waits for both, then a further reading pause (0.42 of a screen; 0.5 on phones) |
| The flight toward the meteoroid | `M.flyX` (how far in), `M.flyZ` (how far right), `M.flyY` (how far up), `M.flyYaw` and `M.flyPitch` (how much the camera turns toward it, in degrees); `M.driftX` and `M.driftZ` (the slow drift on while the cards pass) |
| The meteoroid's place and size | `placeRock` in `story()`: `e0` (at the hold) and `e1` (after the flight), each as a share of the screen across and down plus a radius in px; `M.rockIn0`/`M.rockIn1` (when it fades in) |
| The meteoroid's look | `createRock()` in `main.js`: the shape in `geometry()` (lumps, 20 craters, rough grain, and how much longer than tall it is), the key and rim light directions `l` and `b`, and the colours in the fragment shader `FS`; how fast it turns is the `now * 0.00013` in the story's `write` |
| How the cards assemble | `M.L` (flight), `M.J` (scatter), `M.Yk` (lag away from the rope) and `M.ahead` (how far ahead of the rope the particles start); particle size `cs` in the `cells.configure` call |
| Rope thickness | `M.rHero` (through the words) and `M.rLine` (the cable along the journey); number of loose strings through the words is `N` in `createRope` |
| The cable | `CABLE`: `TWIST` (how tightly the strings wind), `TURN` (how fast they keep turning), `TIERS` (width and opacity of the three weights of line) |
| The rope's colours and glow | `PASTEL` (the colours in turn), `GLOW` (width and opacity of the glow), `M.palStep` (how far one colour runs), `alphaFor` (the fade towards the tail) |
| The rope's head | `HEAD` in `main.js`: `core` (the bright centre), `halo` (the glow round it) and `neck` (how far the bright stretch behind it runs, in px); drawn in `drawHead()` in `createRope` |
| The rope's exit after the last card | in `measure()` of `story()`: `M.tilt` (how far the camera rolls, so the timeline tilts down to the right; phone first), `M.tiltC0`/`M.tiltC1` (over which stretch of the camera's travel it rolls; it levels again during the flight), `M.zRun` (where the camera stops following it), and `M.fade0`/`M.fade1` (when it fades). How far out of focus it goes is `DEFOCUS` in `main.js` and the `blur` of the rope's draw; how its trail draws out is `trail` in the story's `write` |
| The particles behind the cards | the `dust.configure` call: `n` (how many) and `depth`; `more` is the second batch spread along the flight |
| The out-of-focus glow behind the words | `SOFT` in `createRope` |
| Card size | `--card-w` and `--card-h` in the tokens at the top of `style.css`; the layout inside a card follows the card's width (`cqw`) |
| The grain | `--grain` in the tokens at the top of `style.css`: one noise for every pastel and gradient (the journey cards, the backdrop, the reel and statement, the case covers, the phone screens and the concept cards on hover). It is the top background layer with `background-blend-mode: overlay`. `--grain-mint` is the same noise already blended into the mint, for the tall mint sections, where it is cheaper to paint; change both together |
| The drawings' loops | `march`, `float`, `edit` and `sun` keyframes after the drawings in `style.css` |
| Concept card size | `--card-w`, `--card-h` on `.concepts` |
| How the work comes in | the `cases` module in `main.js`: the title's and cards' opacity, rise, scale and tilt |
| Case card size | `width` on `.cases__list` (`min(960px, 70vw)`; full width on phones) |
| The black/mint colour change | `.backdrop` in `style.css` (the colours and the 1s transition); where it changes is `want` in the `backdrop` module in `main.js` (half way through the empty stretch before the reel, and before the concepts) |
| The empty stretches between sections | `--join` in `style.css` (80vh; 60vh on phones): the whole of it before the reel and the concepts, 0.6 of it before the statement and half before the contact |
| The space in the black stretches | the `spaceField` module in `main.js`: how many dust specks, motes, far stones and near stones there are (the first number in each `add(…)`, phone first), their sizes, and how much slower than the page they slide (`par`, from 0.1 far back to 0.55 close). It starts below the story (which has its own) and fades out with the black (`.space-field` in `style.css`). The stones are the story's sheet (`STONES`), so they appear once it has been drawn |
| Reel caption size | `.reel__cap` in `style.css`; `--reel-k` (set in the reel's `measure`) shrinks it by as much as the reel's perspective enlarges it, so on screen it matches the journey cards |
| Scroll length of the reel and concepts | `height` on `html.motion .reel` and `html.motion .concepts` |
| Smooth-scroll weight | `approach(current, target, 0.1, …)` in the `smooth` module (smaller is floatier) |

Smooth wheel scrolling is turned off on touch devices, which keep their own native scrolling.

## Type

A modern sans and a mono, as in the Figma: Figtree for everything you read, and Geist Mono, small and uppercase, for navigation and labels. There are no italics anywhere; emphasis is bold. The weights are kept to a few: light (300) for the lines that lead in, as in the Figma, regular (400) for copy, and semibold (600) or bold (700) for the key words and statements. The tagline in the first fold is Figtree too, in capitals. Only MAYANK (in the first fold and the footer) and the M keep their own face, Anton. The families and one scale are set as tokens at the top of `style.css`; phones step a few sizes down.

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
| The tagline, headlines, card titles, copy, buttons | Figtree (variable, 300–900) |
| Navigation, labels, notes | Geist Mono |

## Accessibility

- With *reduce motion* turned on, nothing moves with scroll. The hero's four lines and the role stack flat above the journey, the journey becomes a grid of cards, the reel becomes a plain list, and the concept cards stack.
- The header uses a difference blend, so it stays readable over black, pastel and mint sections.
- The rope, the particles, the dust, the stones, the space behind the lower sections and the meteoroid are decorative and hidden from screen readers; the words themselves stay ordinary text. Without WebGL the meteoroid and the stones round the words are simply left out (the dust and the motes stay). The cloned reel rows are hidden from screen readers too.
