# MORPH — Art Through Code

**Track III: Shader Sorcery**, The Exchange @ RIT CSE Tech Fest 2026

> Every pixel is programmable. Drawing commands decide what exists; mathematics decides how it behaves.

MORPH is a playground where math formulas become living, animated art, and where a drawing you write in code can be brought to life pixel by pixel.

## Run it

No install, no build, no internet needed.

1. Open `index.html` in Chrome or Edge.

(Optional: `python -m http.server` and open http://localhost:8000.)

## The flow

**Landing page → 1 · Draw → 2 · Animate → Explore patterns.** Click the MORPH logo to return to the landing page.

### 1 · Draw: a pixel-art editor (120 × 80 canvas)
- **Tools:** Pencil (B), Eraser (E, or right-drag), Fill (G), Line (L), Rectangle (U), Circle (O), Colour picker (I)
- Brush sizes 1–8, 24-colour palette plus a custom colour picker
- **Mirror mode** for symmetric art, grid toggle, **Undo/Redo** (Ctrl+Z / Ctrl+Y, 60 steps), Clear
- **Templates** (Cherry Blossom, Starburst, Sunset Sea) with thumbnails, to start from and edit
- **Live preview:** a small animated view of your drawing moving with the current motion, updated as you draw
- **First-time hints** guide new users through Draw, Animate and Patterns (shown once each)
- **Draw with code instead:** a turtle drawing language (below) that writes onto the same canvas, so code and hand-drawing mix freely

### 2 · Animate: your pixels, driven by math
Every pixel of your drawing becomes a particle. Two formulas, `dx` and `dy`, move each one every frame (see "Morph a Drawing" below). Two ways to write them:
- **Expression mode:** type the formulas directly.
- **Workflow mode:** no code. Connect blocks: Input → × Frequency → + Time × Speed → Function → × Amplitude → Output. Each chain generates a real formula, shown live, so both modes produce the same animation.

### Explore patterns: formula → animated artwork
Type a formula in `x`, `y` and `t`. It is evaluated at every point of the screen, and the value picks a colour from a curated palette.

- **3 styles:** *Field* (smooth colour), *Contour* (glowing level lines), *Liquid* (space is bent before the formula runs, for marbled, ink-like motion)
- **8 hand-tuned palettes** (Ocean Glass, Ember, Gold Leaf, Sakura, Aurora, Violet Dusk, Ink, Moss)
- **10 gallery presets**, which melt smoothly into one another when switched
- **Auto-sliders:** any unknown name in a formula (e.g. `freq`, `swirl`) instantly becomes a slider

### Morph a Drawing: how Animate works
Every pixel painted (by hand or by code) becomes a particle; two formulas `dx` and `dy` move each pixel every frame.

- Render as crisp **Pixels** or glowing **Particles** with bloom and trails
- **Mouse pushes particles** away
- Drawings assemble from scattered particles when loaded
- Presets: Cherry Blossom, Starburst, Sunset Sea; motions: Breeze, Waves, Ripple, Dissolve, Petal Rain, Twist

## Formula language

| | |
|---|---|
| Variables | `x`, `y` (position, y points up), `t` / `time`, `r` (distance from centre), `a` (angle), `mx`, `my` (mouse), `n` (random per pixel, 0–1), `pi`, `tau` |
| Operators | `+ - * / % ^` (also `**`), parentheses, unary minus |
| Functions | `sin cos tan abs sqrt floor ceil fract sign atan exp log` · `min max pow mod atan2 noise step` · `mix clamp smoothstep` |
| Parameters | any other name → auto-slider |

Safe by design: formulas are tokenized, parsed (recursive descent) and compiled into closures. **No `eval` or `new Function`**, so only this grammar can ever run. Division by zero, `sqrt` of a negative and `log(0)` return safe values; non-finite results become 0. Formulas are limited to 500 characters and 48 levels of nesting.

Errors are explained in plain language with a caret under the problem, and the last working artwork keeps running:

```
Missing operator before "x" — did you mean * ? (write 2*x, not 2x)
2x + 1
 ^
```

## Drawing language

Grid is 120 × 80. The cursor starts in the centre facing right.

| Command | Meaning |
|---|---|
| `COLOR #ff77aa` / `COLOR pink` | set paint colour |
| `MOVE n` | move n steps without painting |
| `PAINT n` | paint n steps forward |
| `TURN LEFT` / `TURN RIGHT` / `TURN deg` | rotate (positive = clockwise) |
| `FACE UP/DOWN/LEFT/RIGHT` / `FACE deg` | absolute direction |
| `GOTO x y` | jump to a cell |
| `BRUSH n` | brush size 1–12 |
| `CIRCLE r` | filled circle at the cursor |
| `SCATTER count radius` | random dots around the cursor (seeded, so repeatable) |
| `SAVE` / `RESTORE` | push / pop cursor state (for branches) |
| `REPEAT n { ... }` | loop (nestable) |
| `// comment` | ignored |

Guards: a 200,000-step execution limit (no infinite programs), REPEAT max 10,000, nesting max 20, and clear line-numbered errors with typo suggestions ("did you mean PAINT?").

## Colour themes

Pick a theme from the colour dots in the top bar: **Hunyadi** (default), **Midnight**, **Sakura**, **Forest**, **Mono**. The whole interface and canvas background switch instantly, and your choice is remembered next time.

## Controls

`Space` play/pause · `M` mutate (nudges every constant, sometimes swaps the palette) · `H` hide UI · `F` fullscreen · `R` reset time · **Export PNG** saves the current frame.

## Project structure

No framework, no build step, no dependencies: plain HTML, CSS and JavaScript, so it runs by opening `index.html`.

```
morph/
├── index.html               page layout: landing, top bar, side panels, editors
├── css/
│   ├── style.css            layout, landing page, editor tools
│   └── pixel-theme.css      UI theme built on CSS variables (default: yellow #E09F3E, auburn #9E2A2B, slate #335C67, vanilla #FFF3B0)
└── js/
    ├── formula.js           formula language: tokenizer → recursive-descent parser → closure compiler
    ├── palettes.js          hand-tuned palettes → 256-entry colour lookup tables
    ├── presets.js           pattern gallery, drawing templates, motion presets
    ├── drawing-language.js  turtle drawing language: parser + interpreter with safety limits
    ├── renderers.js         app state, pattern renderer (field/contour/liquid), particle renderer with bloom
    ├── ui.js                error display, auto-sliders, presets, palettes, mode switching
    ├── editor.js            pixel-art editor: tools, mirror, undo/redo, flood fill
    ├── controls.js          mutate, buttons, keyboard shortcuts, film grain, resize
    ├── workflow.js          Workflow mode: visual block chains that generate formulas
    ├── extras.js            onboarding hints, live animated preview while drawing, template thumbnails
    ├── themes.js            5 colour themes (Hunyadi, Midnight, Sakura, Forest, Mono), switchable live and remembered
    └── main.js              animation loop and start-up
```

Scripts are loaded in this order as classic scripts (not ES modules), so the app also works from `file://` without a local server.

## How it works

- **Formulas** are parsed into a syntax tree and compiled into a tree of small JavaScript closures once per edit, then evaluated tens of thousands of times per frame. There is no `eval`/`new Function`.
- **Patterns** are rendered at low resolution into an off-screen canvas and smoothly upscaled, which gives a soft painterly look and keeps it fast.
- **Particles** are grouped by colour so each colour is set once per frame; bloom is a blurred quarter-size copy added back with `lighter` blending.
- **Transitions** blend the old and new formula values and palettes over ~1 second.
