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

The type, spacing and scroll feel follow liminalrecruitment.com. Colours and the order of the folds follow the Figma file.

## The flow

The first three folds are one continuous camera shot. A single 3D camera in `main.js` films the words (as CSS 3D) and the rope (on a canvas), so both share the same perspective.

1. **Hero.** Only the words are shown, written on the faces of an invisible cuboid that is seen at an angle. MAYANK sits on the front face. On scroll the cuboid turns, MAYANK tips up and away, and the tagline comes up from below.
2. **The rope comes in.** A rope of many thin strings comes from the back left, along the cuboid's long axis and in the same perspective as the words. It passes behind the tagline, going soft and out of focus there, and the camera eases back a little.
3. **Head on.** The camera swings round to face the rope's end, and the words slide away to the left and fade.
4. **The turn.** The rope turns to the right and the camera pulls back with it until it faces the journey square on. The part of the rope that came in fades into the distance.
5. **Journey.** The first three chapters (mint, sand, teal) assemble from small square particles together, and the first chapter's left edge stays on the screen's left edge. After that the camera follows the rope, and each later chapter (blue, lavender) assembles at the right of the screen as the rope reaches it. Along the journey the rope is one fine, straight line.
6. **The end of the rope.** The rope turns up the right edge of the lavender chapter and leaves through the top of the screen. Its tail follows, and the chapters break back up into particles behind it as the case studies arrive.
7. **Case studies.** Big cards, one after another, each rising into place as it scrolls in.
8. **Film reel.** The background fades to mint. Five photos sit on a negative film reel that rolls as you scroll, tilted to the left, with its top and bottom dissolving into the background. Each frame develops from negative to colour as it reaches the front, and its caption rolls in beside it.
9. **Statement.** "My mind never switches off…" blurs in one word at a time.
10. **Concepts.** On black, three tall interaction-concept cards slide in one at a time as you scroll. The next card waits at the right edge, dimmed.
11. **Contact** fills one screen: a short line, "Let’s talk." and three buttons. Then a footer with MAYANK, which rotates into place the same way as the hero.

## Things to replace

- **Film reel photos:** replace `assets/img/reel/01.jpg` to `05.jpg` with your own pictures (3:2 landscape, about 1200×800). Photos 1 and 3 currently use your sticker and DigiMantra photos. Photos 2, 4 and 5 are plain placeholders.
- **Film reel captions:** the five `.reel__cap` blocks in `index.html` ("Add a line about Photo one…").
- **Case studies:** the three `.case` cards. Each has a coloured cover (swap in an image), a title, a short line, and a `href="#"` link to point at your case study.
- **Concept cards 2 and 3:** placeholders. Card 1 uses the Spotify floating-disc copy from the Figma.
- **Contact:** `your@email.com` on the Email me button, plus the LinkedIn and Résumé links (both `#` for now).

## Tuning

Most of the story's numbers live in `measure()` inside `story()` in `main.js`. Distances are in CSS px, and scroll stages are in screen heights (`H`).

| What | Where |
| --- | --- |
| Size of the hero words | `--cw` on `.hero` in `style.css` |
| The opening camera angle | `yaw0` and `pitch0` in `story.measure` |
| The head-on shot | `M.P2` and `M.P2b` (aim, yaw, pitch, distance) |
| Scroll stages | `M.rot0`/`M.rot1` (the turn of the words), `M.k0` (rope in), `M.k1`/`M.k2` (camera swings to head on), `M.k3`/`M.k4` (the rope turns into the journey), `M.r0`/`M.r1` (the tail leaves and the chapters scatter) |
| When the first three chapters form | `M.g0`, `M.g1` |
| How fast the rope travels along the journey | `M.v` (world px per px of scroll) |
| Where the rope's head sits on screen | `M.lead` (0.38 of the width right of centre; 0.62 on phones) |
| Where the camera stops at the end | `M.camEnd` (the lavender chapter's edge at 62% of the width) |
| How the chapters assemble | `M.L` (flight), `M.J` (scatter) and `M.Yk` (lag away from the rope); particle size `cs` in the `cells.configure` call |
| Rope thickness | `M.rHero` (through the words) and `M.rLine` (along the journey); number of strings is `N` in `createRope` |
| The turn radii | `M.R1` (into the journey) and `M.R2` (up the last chapter) |
| The out-of-focus glow behind the words | `SOFT` in `createRope` |
| Panel width | `--pw` in the tokens at the top of `style.css` |
| Concept card size | `--card-w`, `--card-h` on `.concepts` |
| Scroll length of the reel and concepts | `height` on `html.motion .reel` and `html.motion .concepts` |
| Smooth-scroll weight | `approach(current, target, 0.1, …)` in the `smooth` module (smaller is floatier) |

Smooth wheel scrolling is turned off on touch devices, which keep their own native scrolling.

## Type

The type follows liminalrecruitment.com: a light serif for headlines and copy, and Libre Franklin (the sans liminal itself uses) for the wordmarks and labels. There are two families and one scale, set as tokens at the top of `style.css`. The wordmarks (MAYANK and the M) are sized to fit instead, and phones step a few sizes down.

| Token | Size (desktop) | Used for |
| --- | --- | --- |
| `--fs-hero` | up to 200px | “Let’s talk.” |
| `--fs-1` | 64px | Statements: “Some of my recent work”, “My mind never switches off…” |
| `--fs-2` | 40px | Chapter and case-study titles |
| `--fs-3` | 28px | Concept titles, contact buttons |
| `--fs-4` | 20px | Body copy |
| `--fs-5` | 15px | Notes and captions |
| `--fs-label` | 12px | Navigation (Libre Franklin, uppercase) |

| Role | Font |
| --- | --- |
| MAYANK (hero and footer), the M mark, navigation | Libre Franklin |
| Headlines (light, 300), copy (400), emphasis (italic) | Newsreader, a free stand-in for liminal's Denton |

MAYANK on the hero is fitted to the face of the cuboid, so it has no fixed size. If you hold a Denton licence, add its `@font-face` and put `"Denton"` first in `--font-serif`.

## Accessibility

- With *reduce motion* turned on, nothing moves with scroll. The hero words stack flat above the journey, the journey becomes a row of cards, the reel becomes a plain list, and the concept cards stack.
- The header uses a difference blend, so it stays readable over black, pastel and mint sections.
- The rope and the particle canvas are decorative and hidden from screen readers. The cloned reel rows are hidden from screen readers too.
