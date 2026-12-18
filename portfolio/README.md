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
2. **The rope comes in.** A rope of many thin strings comes from the back left, along the cuboid's long axis and in the same perspective as the words. It passes behind the tagline, going soft and out of focus there, and the tagline's two lines ease apart as it crosses, so the rope ends up running through a clear gap between them. The camera eases back a little.
3. **Square on.** The camera swings round until it faces the words and the rope square on. The rope is now one straight line running left to right behind the tagline. It never turns.
4. **The pan.** The rope's head waits while the camera moves on to where the journey starts. The words slide away to the left and fade, until only the tip of the rope is left at the screen's left edge, where the first chapter begins.
5. **Journey.** The rope runs on to the right, now a cable of twelve fine strings, in the clean line style of the first rope, that wind loosely round each other and keep slowly turning, so you can see them pass over one another. Each string is one continuous line, so the cable never breaks up as it moves. Each chapter assembles from small square particles as the rope reaches it: mint, then sand, then teal. Once the head is near the right of the screen, the camera follows it again, and the blue and lavender chapters assemble the same way. The rope fades smoothly from light to dark where it crosses a chapter. Each chapter is nearly half the screen wide, so there is time to read it. Its title is in three steps: a quiet line that leads in, the key words big and in italic, then softer copy. The drawings keep moving quietly: the dashed outlines creep along, the keyframe dot travels its path, the toggle flips, and the UI/UX window floats off its shadow while its lines of text ease in and out. The photos stay still.
6. **The end of the rope.** The camera slows to a stop with the lavender chapter's right edge on the screen's right edge. The rope bends down there, flush with the edge, and runs down out of the bottom of the screen. As it reaches the bottom, its tail sweeps through and the chapters break back up into particles behind it, and the case studies arrive.
7. **Case studies.** As the section comes up, the rope's fine strings draw in again from the top centre and sweep off past the right edge, above "Some of my recent work". The wire then stays where it is, faded, and the big cards scroll up over it one after another, each rising into place.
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
| Scroll stages | `M.rot0`/`M.rot1` (the turn of the words), `M.k0` (rope in), `M.k1`/`M.k2` (camera swings to square on), `M.k3` (the camera reaches the journey; the rope runs on from here), `M.r0`/`M.r1` (the rope touches the top; the tail sweeps through and the chapters scatter) |
| Where the rope's head is at each stage | `z1`, `z2` and `zA`, next to the scroll stages |
| Where the journey starts | `M.xJ` (the first chapter's left edge, measured from the words) |
| Where the Journey link lands | `M.jAt` |
| How fast the rope travels along the journey | `M.v` (world px per px of scroll) |
| Where the rope's head sits on screen | `M.lead` while the words turn (0.38 of the width right of centre; 0.62 on phones), then `hp` in `measure` along the journey (0.84 of the width; 0.78 on phones) |
| Where the camera stops at the end | `M.camEnd` (the lavender chapter's edge on the screen's right edge) and `M.stopD` (how far it slows down over) |
| How the chapters assemble | `M.L` (flight), `M.J` (scatter), `M.Yk` (lag away from the rope) and `M.ahead` (how far ahead of the rope the particles start); particle size `cs` in the `cells.configure` call |
| Rope thickness | `M.rHero` (through the words) and `M.rLine` (the cable along the journey); number of loose strings through the words is `N` in `createRope` |
| The cable | In `createRope`: `NC` (number of strings), `C_TWIST` (how tightly they wind), `C_TURN` (how fast they keep turning), `TIERS` (width and opacity of the three weights of line) |
| The bend down the last chapter | `M.R2` (radius) |
| The out-of-focus glow behind the words | `SOFT` in `createRope` |
| Panel width | `--pw` in the tokens at the top of `style.css` (46% of the screen width) |
| The drawings' loops | `march`, `float`, `edit` and `sun` keyframes after the drawings in `style.css` |
| Concept card size | `--card-w`, `--card-h` on `.concepts` |
| The wire behind the case studies | `caseWire()` in `main.js`: its path is in `measure`, the strings in `N` and `TIERS`; how faded it rests is `fade` in `read` |
| The black/mint blends | `.fade--to-mint` and `.fade--to-ink` in `style.css`; their stops are worked out in OKLab with an ease at both ends |
| Scroll length of the reel and concepts | `height` on `html.motion .reel` and `html.motion .concepts` |
| Smooth-scroll weight | `approach(current, target, 0.1, …)` in the `smooth` module (smaller is floatier) |

Smooth wheel scrolling is turned off on touch devices, which keep their own native scrolling.

## Type

The type follows liminalrecruitment.com: a light serif for headlines and copy, and Libre Franklin (the sans liminal itself uses) for labels. The wordmarks (MAYANK on the hero and the footer, and the M) are in Anton, a tall condensed display face. The families and one scale are set as tokens at the top of `style.css`. The wordmarks are sized to fit instead, and phones step a few sizes down.

| Token | Size (desktop) | Used for |
| --- | --- | --- |
| `--fs-hero` | up to 200px | “Let’s talk.” |
| `--fs-1` | 64px | Statements: “Some of my recent work”, “My mind never switches off…” |
| `--fs-chapter` | 38–72px | Journey chapter titles: the key words, in italic |
| `--fs-chapter-in` | 20–32px | Journey chapter titles: the words that lead in |
| `--fs-2` | 40px | Case-study titles |
| `--fs-3` | 28px | Contact buttons |
| `--fs-lead` | 18–27px | Journey chapter copy |
| `--fs-4` | 20px | Body copy, concept titles |
| `--fs-5` | 15px | Notes, captions and the concept-card lists |
| `--fs-label` | 12px | Navigation (Libre Franklin, uppercase) |

| Role | Font |
| --- | --- |
| MAYANK (hero and footer), the M mark | Anton |
| Navigation | Libre Franklin |
| Headlines (light, 300), copy (400), emphasis (italic) | Newsreader, a free stand-in for liminal's Denton |

MAYANK on the hero is fitted to the face of the cuboid, so it has no fixed size. If you hold a Denton licence, add its `@font-face` and put `"Denton"` first in `--font-serif`.

## Accessibility

- With *reduce motion* turned on, nothing moves with scroll. The hero words stack flat above the journey, the journey becomes a row of cards, the reel becomes a plain list, and the concept cards stack.
- The header uses a difference blend, so it stays readable over black, pastel and mint sections.
- The rope and the particle canvas are decorative and hidden from screen readers. The cloned reel rows are hidden from screen readers too.
