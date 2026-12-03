# Adaptive Intelligence Lab

Website for the Adaptive Intelligence Lab, School of AI Software, Soongsil University.
Led by Prof. Namyup Kim.

**Live:** https://ail-ssu.github.io (target: https://ail.ssu.ac.kr)

## What this is

A hand-written static site. No framework and no dependencies: ten HTML files, one
stylesheet, one script. Push to `main` and GitHub Pages serves it.

That choice is deliberate: a lab site is edited a few times a month by people who are not
web developers, and a toolchain that rots between edits is worse than a little repetition.
The cost is that the header and footer are duplicated across the pages by hand.

```
index.html  research.html  publications.html  news.html  gallery.html
people.html      the listing: a short card per person
people-pi.html   the PI's full profile, one click down from the listing
join.html   join-kr.html (Korean recruiting page)  404.html
assets/css/style.css      the whole design system, tokens first
assets/js/main.js         theme, drawer, scroll reveal, topic filter, hero
                          carousel, teasers + lightbox, panning figures
assets/fonts/             the display face, self-hosted
assets/img/pub/teaser/    one 16:10 teaser per paper, 1-4 frames each, two sizes
assets/img/lab/           lab photographs, generated
assets/img/research/      the photographs and renders the figures use
assets/video/             the WEDGE comparison clip
assets/img/               people/ brand/ + og-cover-v2.png
CONTRIBUTING.md           how to add news, papers, photographs and people
LICENSE                   MIT for the code, all rights reserved for the content

../website-source/          NOT part of the site - everything in THIS folder is served
  VERIFY.md               what must be confirmed before launch
  SOURCE-FACTS.md         every fact on the site, traced to its source
  DEPLOY.md               GitHub org + Pages + custom domain setup
  lab-photos/             originals of the lab photographs (see its README)
  figure-src/             sources and tools for every generated picture (below)
```

## Generated pictures

Three things on the site are generated, and their sources live outside the published
folder in `../website-source/`:

| On the page | Source | Tool |
|---|---|---|
| Research figures (`fig-00` ... `fig-03`) and the project thumbnail (`hero`) | `figure-src/research-figs/<name>.py` | `figkit.py`, `glyphs.py`, `render_fig.py` |
| Publication teasers | `figure-src/teasers/<key>/index.html` + `meta.json` | `teaser-kit/shoot.py`, `base.css`, `SPEC.md` |
| Lab photographs (home page, Gallery) | `lab-photos/*.jpg` + optional `photos.json` | `build.py` |

`build.py` puts them into the pages. In the HTML each one sits between a pair of comment
markers (`<!-- FIG:fig-01 -->` ... `<!-- /FIG:fig-01 -->`, `TEASER:`, `HERO:`, `LAB:`); **never edit between the markers by hand** - re-run:

```bash
cd ../website-source/figure-src
python build.py            # rewrites every marked block
python build.py --check    # reports, writes nothing
```

That is the only "build" there is, and it is only needed after a picture or a
photograph changes.

### The figures

The Research page is one programme - a real-to-sim-to-real loop - drawn as an overview
(`fig-00`) and one figure per thread in progress (`fig-01` Twin, `fig-02` World, `fig-03`
Ground). They are built like a paper's method figures: the programme's own photographs
and renders, named module boxes, arrows that say what feeds what.

They are inline SVG, so the drawing follows the light and dark themes and stays sharp at
any size; the photographs inside sit on a white mat in both. The markup carries no colour
and no stroke width: every mark has role classes and one tone class, and section 18 of
the stylesheet resolves them against the theme tokens. Rules that hold across the set,
all of them linted by `render_fig.py`:

- **Two line weights on the whole site.** 2 units for outlines and connectors, 1.25 for
  fine detail. Round caps and joins.
- **Connectors land on edges.** They are built from box anchors, so both ends sit exactly
  on the things they join, and no connector cuts through a box or a label.
- **One palette.** Ink, grey, the lab blue, and a single orange accent that means "look
  again" (the feedback loop, a truncated rollout). The linter rejects any other hue: a
  figure is told apart by its structure and labels, not by its colour.
- **Type scale 12 / 13 / 14 / 16 / 20.** A figure is drawn 1000 units wide for a ~976px
  column, so one unit is one pixel on a desktop. On a phone the figure keeps a floor
  width and its box pans sideways.
- **Nothing asserts a number the research has not produced**, and no model, dataset or
  internal project name appears in a figure. Work in progress is drawn as a design.

The pictures the figures use are in `assets/img/research/`. To change a figure: edit
`research-figs/figNN.py`, run it, run `python render_fig.py fig-NN.svg` (it must exit 0 -
look at the three previews it writes), then `python build.py`. An earlier, more abstract
set of drawings is kept in `research-figs/_round1/` for reference only.

### The teasers

Every paper gets the same 16:10 slot: frames that cross-fade (about two seconds each),
or a compare pair behind a draggable divider. Only one teaser on the page moves at a
time - the one under the pointer, otherwise the one nearest the middle of the window -
none move under `prefers-reduced-motion`, and "Pause figures" beside the topic filter
stops them all. Over a teaser, small previous / next discs step it by hand; the button at
its bottom right opens it large (the picture itself is not a click target). The rules for making one are
in `teaser-kit/SPEC.md`; `CONTRIBUTING.md` has the steps.

### The home page's picture

A lab photograph leads the page and **overlaps the copy**: on a wide screen its left
part runs under the text and dissolves there; as the window narrows it gives up width
more slowly than the text column does, so it slides further under; below 48em it drops
under the copy and is pulled up beneath the last row of buttons. All of it is section 5
of the stylesheet, derived from three lengths (`--copy`, `--photo`, `--overlap`) measured
in container-query units against the hero itself.

Legibility is one rule rather than a set of tuned scrims: the photograph is masked so it
is at most 7% visible wherever body text can be. `check_hero.py` measures the real
contrast of every line against the pixels behind it, at twelve widths in both themes -
run it after changing the copy, the widths or the photograph.

With more than one photograph the picture is a carousel that cross-fades every six
seconds (`data-autoplay`). It holds while the pointer or the keyboard focus is on it,
stops for good once the visitor steers it, and never starts under
`prefers-reduced-motion`. With one photograph nothing moves and no controls are built;
with none, the copy stands alone.

### The research project

The research is one programme - a real-to-sim-to-real loop - so it is one entry: a card
with a thumbnail. On the home page the card links to `research.html#r2s2r`; there the
same card is the `<summary>` of a `<details>`, and opening it shows the overview figure
and the modules (Twin, World, Ground; Policy next). A link to `#twin`, `#world`,
`#ground` or `#policy` arrives with the project already open.

## Run it locally

```bash
python -m http.server 8765
```

<http://localhost:8765>. No install required.

## Design

The visual language follows the Spatial Intelligence Lab site at Chung-Ang University
(the design reference the PI chose), rebuilt from scratch in plain CSS, with **Soongsil
University's official CI colours** in place of that site's navy:

| Token | Hex | Soongsil CI |
|---|---|---|
| `--ssu-700` | `#006794` | SSU Dark Blue, Pantone 308 |
| `--ssu-500` | `#009BCB` | SSU Medium Blue, Pantone 3135 |
| `--accent-400` | `#5EC1C3` | SSU Light Blue, Pantone 325 |

Soongsil publishes no official hex values, only Pantone and CMYK; these were sampled from
the official logo artwork. See `../website-source/SOURCE-FACTS.md`.

Dark mode works by **inverting the colour ramp** rather than adding overrides: in dark mode
`--ssu-50` becomes the darkest step and `--ssu-900` the lightest, so every component keeps
using the same token names. `--ssu-950` is the one exception - it stays dark in both themes
because it is the footer ground.

Colour is kept to one family on purpose: the Soongsil blues, neutral greys, and one
orange accent used only for "look again" - the feedback loop in the figures. Modules are
told apart by their number and name, not by hue.

Fonts: the display face (Plus Jakarta Sans) is self-hosted in `assets/fonts/`. The body
face (Pretendard) comes from a CDN, loaded as a non-blocking stylesheet so a slow CDN
delays the font, not the page.

## Before launch

Work through **`../website-source/VERIFY.md`** - it lists what only the PI can confirm -
and run the four checks in `CONTRIBUTING.md`.

> Anything placed inside this folder is published, this file included. Keep working
> notes, personal contact details and strategy documents in `../website-source/`, which
> sits outside the site root.

## Handover

The site lives in a GitHub organization so that ownership can be transferred without
touching anyone's personal account. If the `ail.ssu.ac.kr` custom domain is ever revoked,
**both** URLs break until someone removes the custom domain in Settings → Pages, which
reverts the site to `ail-ssu.github.io`. See `../website-source/DEPLOY.md`.
