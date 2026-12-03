# Editing this site

There is **no build step** for text. The files you edit are the files that get served, and
you need a text editor and nothing else. The one exception is pictures that are generated
(research figures, publication teasers): those are made outside this folder and placed by
one script - see "Add a publication" below and `README.md`.

> **Everything in this folder is published.** GitHub Pages serves every file here,
> including `.md` files. Working notes, personal contact details and strategy documents
> belong in `../website-source/`, which is outside the site root.

## Preview locally

```bash
cd adaptive-intelligence-lab
python -m http.server 8765
```

Then open <http://localhost:8765>. Edit a file, save, refresh. That's the whole loop.

## Where things live

```text
index.html          Home: name, slogan and claim over a lab photograph; news;
                    one research project card; join CTA
research.html       The research project: a card that opens into the detail
publications.html   Three stacked sections (Conference / Journal / Thesis & patent),
                    each grouped by year, each paper with a teaser
people.html         PI card, students, alumni
people-pi.html      The PI's profile
news.html           Full news list (generated from website-source/news.json)
gallery.html        Lab photographs (generated)
join.html           Open positions + contact + map
join-kr.html        The same, in Korean. <html lang="ko">; linked from join.html
                    by the .lang-switch chip, and vice versa. Keep the two in step.
404.html            Not-found page. ROOT-ABSOLUTE paths, unlike every other page.

assets/css/style.css     Everything visual. Section 1 is the colour tokens.
assets/js/main.js        Theme toggle, drawer, scroll reveal, topic filter, hero
                         carousel, teasers + lightbox
assets/fonts/            The display face, self-hosted
assets/img/pub/teaser/   One 16:10 teaser per paper: <key>-N.webp (1600x1000) and
                         <key>-N-800.webp, both GENERATED
assets/img/lab/          Lab photographs, GENERATED - never put originals here
assets/img/research/     Photographs and renders used inside the research figures
assets/video/            Comparison clips used by teasers
assets/img/people/       Member portraits (3:4 crop, 600x800)
assets/img/brand/        Logos and favicons
LICENSE                  MIT for the code; the content is all rights reserved

../website-source/              NOT published.
  lab-photos/                 originals of the lab photographs
  figure-src/                 sources and tools for every generated picture:
    build.py                  writes the generated blocks into the pages
    check_site.py             links, assets, structure          } run all three
    check_behaviour.py        the scripted behaviour, in a browser } before you push
    check_hero.py             legibility of the copy over the photo }
    check_fill.py             text inside cards runs to the card's edge
    snap.py                   screenshot any page at any width
```

## The one thing to know about the header and footer

They are **duplicated by hand in every page** — the price of having no build step. If
you change a nav item, the footer address or the email, you must change it in **every**
HTML file. To confirm they have not drifted:

```bash
# every footer should hash identically
for f in *.html; do
  printf "%-20s %s\n" "$f" "$(sed -n '/<footer class="site-footer">/,/<\/footer>/p' "$f" | md5sum | cut -c1-8)"
done
```

(404.html will differ — its links are root-absolute on purpose.)

---

## Add a news item

One place: **`website-source/news.json`** (outside this folder - working files are not
published). Add an entry at the TOP, newest first, then run the build:

```json
{
  "id": "short-slug",
  "date": "2026.12",
  "category": "Publication",
  "title": "Headline in sentence case",
  "text": "Optional. One sentence: what the thing is, not just that it happened.",
  "link": { "label": "Read the paper", "href": "https://arxiv.org/abs/..." },
  "thumb": { "logo": "cvpr2027", "badge": ["CVPR", "2027"] }
}
```

```bash
python website-source/figure-src/build.py
```

That fills `news.html` (every item) and the home page (the newest four, as tiles).
Never edit the HTML between the `NEWS:` markers by hand - the next build overwrites it.

- `id` becomes the anchor (`news.html#short-slug`). Do not change it once published.
- `category` is one of Lab, Recruiting, Publication, Award, Grant, Milestone.
- `text` and `link` are optional. Old paper news needs no sentence.
- `thumb.logo` names a file in `assets/img/news/` without its extension (`.svg`, `.webp`,
  `.png` or `.jpg`); `"ssu"` is the university symbol, `"lab"` the lab's mark and name.
  `"photo": "2611-lab"` (a post folder in `website-source/lab-photos/`, or one file name in
  it) fills the tile with that photograph instead; keep a `"logo"` beside it as the fallback.
  `"swap": "2611-lab"` keeps the logo; on the news page the tile then cross-fades
  between the logo and the post's cover, and a click opens the post's photographs
  (`"swap": "2502-graduation"` opens both graduation photographs). The home page
  shows the logo only. When there is no such file the
  two `badge` strings are typeset on the same tile instead, so a new venue works
  before anyone has found its logo.
- To make a logo file from a venue's own artwork (PNG or SVG), keep the original in
  `website-source/news-logos/`, note its source in `SOURCES.md` there, and run
  `python -I website-source/figure-src/news_logos.py <original> <name>`. It crops and
  scales; it does not redraw. The tile is white in both themes, and takes the logo's
  own colour when the artwork comes on a dark ground.

---

## Add a publication

In `publications.html`, find the right section (`Conference papers`, `Journal articles`,
`Thesis & patent`) and the right year inside it. Three things to update by hand:

1. The `<span class="count">` for that year - it is not computed.
2. If the year does not exist, copy a whole `<section>` and change the `<span class="pub-year">`.
3. Add the paper to the `ItemList` JSON-LD block in the `<head>`.

```html
<li class="reveal" data-tags="referring vlm">
  <article class="pub-item pub-item--media">
    <div class="pub-media">
      <!-- TEASER:kim2027key -->
      <!-- /TEASER:kim2027key -->
    </div>
    <div class="pub-body">
      <h3 class="pub-title">Exact Paper Title As Published</h3>
      <p class="pub-tldr">One plain sentence: what the paper does and why it matters.</p>
      <p class="pub-authors">First Author, <span class="me">Namyup Kim</span>, Last Author</p>
      <p class="pub-venue">Conference Name Written Out In Full (ACRONYM) 2027</p>
      <div class="pill-row">
        <span class="pill pill--award">Oral</span>
      </div>
      <div class="pub-links">
        <a href="https://arxiv.org/abs/XXXX.XXXXX" target="_blank" rel="noopener noreferrer">arXiv <span aria-hidden="true">&#8599;</span></a>
        <a href="URL" target="_blank" rel="noopener noreferrer">Project <span aria-hidden="true">&#8599;</span></a>
        <a href="URL" target="_blank" rel="noopener noreferrer">Code <span aria-hidden="true">&#8599;</span></a>
      </div>
      <p class="pub-tags"><button class="pub-tag" type="button" data-tag="referring">Referring segmentation</button></p>
    </div>
  </article>
</li>
```

Conventions used throughout:

- Lab members are wrapped in `<span class="me">...</span>`.
- Equal contribution is a plain `*` after the name.
- Venues are written out in full with the acronym in parentheses.
- `data-tags` on the `<li>` and the chips in `.pub-tags` must list the same topics; the
  topic keys are the `data-filter` values of the filter bar at the top of the page.
- The `.pub-tldr` line is one sentence, about twenty words, no jargon the title has not
  already used.
- No teaser yet? Drop `pub-item--media` and the whole `.pub-media` div. Never reuse
  another paper's picture to fill the gap.

**The teaser.** Leave the two `TEASER` comments empty - the markup between them is
written for you. A teaser is 1-4 frames drawn on an 800x500 canvas and exported at
1600x1000 (shown 16:10 everywhere), or a before/after pair. To make one:

```bash
cd ../website-source/figure-src
mkdir teasers/kim2027key                 # the folder name is the key
# write teasers/kim2027key/index.html and meta.json - copy an existing teaser,
# and read teaser-kit/SPEC.md first: it is short and every rule in it is checkable
python teaser-kit/shoot.py teasers/kim2027key --out ../../adaptive-intelligence-lab/assets/img/pub/teaser
# look at teasers/kim2027key/preview/sheet.png, fix, repeat
python build.py                          # writes the markup between the markers
```

Add the key and a short title to the `TITLES` table at the top of `build.py`; it is the
name shown when the teaser is opened large. `build.py` also makes the 800px copies the
list uses.

---

## Add lab photographs

The newest photographs are the picture on the home page (up to six, cross-fading when
there is more than one). `gallery.html` shows one card per POST, and **every post is one
folder** in `lab-photos/`, even a post of one photograph (the card shows the count and
opens them in a viewer).

1. Make a folder in `../website-source/lab-photos/` named `YYYY-MM-short-title` or
   `YYMM-short-title` (`2026-11-first-lab-meeting` becomes "First lab meeting", 2026.11)
   and put the photographs in it. They show in file-name order: prefix `01-`, `02-`, ...
   to set it. (A file dropped straight into `assets/img/lab/` is moved to
   `lab-photos/_inbox/`, which is not published - an original must not stay in the
   published folder: it is several megabytes and carries its GPS position.)
2. Describe them in `../website-source/lab-photos/photos.json` - optional, but the home
   page looks better for it:

   ```json
   { "2611-lab":              { "title": "On campus", "hero": true },
     "2611-lab/2611_lab.jpg": { "alt": "One sentence saying what the photograph shows.",
                                "focus": "22% 50%" } }
   ```

   `focus` is where the subject is (a CSS `object-position`). On a wide screen the left
   part of the home-page photograph runs under the text and fades, so the subject should
   end up in the right half: a smaller first number moves the picture right.
   `"hero": false` keeps a photograph out of the home page. A post (folder name) also
   takes `"note"` (a record of the post under the photograph in the viewer, two sentences
   at most; a photograph's own `"caption"` replaces it for that photograph), `"place"`
   (the grey line under the date), `"date"` (to print something other than `2026.11`)
   and `"cover"` (which file is the card's picture); `"strip"` is the focus for the 3:2
   crop the home page uses on a narrow screen.
   The full list, in Korean, is in `lab-photos/README.md`.
3. Run, then look:

   ```bash
   cd ../website-source/figure-src
   python build.py
   python check_hero.py        # the copy must stay legible over the new photograph
   ```

To remove or rename a photograph or a post folder, also delete its old two `.webp`
copies from `assets/img/lab/`, and run `build.py` again (`check_site.py` flags leftovers).

Ask the people in a photograph before publishing it, and check that no screen or
whiteboard in it shows unpublished results.

---

## Update the CV

The CV is written on Overleaf; a git clone of the project sits next to the site
(where, is in `build_cv.py`). Edit it there or on Overleaf, then publish:

```bash
cd ../website-source/figure-src
python build_cv.py      # pulls from Overleaf, writes assets/cv/namyup-kim-cv.pdf
```

The published copy leaves out the personal mobile number in the header; everything
else is the Overleaf PDF. The document icon ("CV (PDF)") under the portrait on
`people-pi.html` links to it.

---

## Add a research project

`research.html` holds one `<details class="card project">` per project; the home page
has a matching `<article class="card project project--link">`. Copy both, change the
`id`, the title, the summary and the thumbnail (a `FIG:` block or an `<img>` in
`.project-thumb`, square). Inside the project, each `<section class="module">` is one
part with its figure. Figures are generated - see README.md, "The figures".

---

## Add a lab member

In `people.html` there is a **commented-out template** under "Students". Uncomment the
`<ul class="member-grid">`, delete the `.empty-state` div above it, and fill in one
`<li>` per person. Remember `width`/`height` on the portrait.

Portraits: **3:4 crop, 600x800**, face in the upper third. They render as rounded
rectangles, not circles.

```bash
python -c "
from PIL import Image
im = Image.open('SOURCE.jpg'); w,h = im.size
th = w*4//3
im = im.crop((0, max(0,(h-th)//4), w, max(0,(h-th)//4)+th)) if th<=h else im
im.resize((600,800), Image.LANCZOS).save('assets/img/people/NAME.jpg', quality=88, optimize=True)"
```

Contact links are icons (`.social-row`): copy an `<li>` from the PI's card and keep the
`aria-label` - it is the link's only name.

---

## Change the colours

Everything is in section 1 of `assets/css/style.css`: `:root` (light) and
`:root[data-theme="dark"]` (dark).

The dark block **inverts** the ramp — `--ssu-50` becomes the darkest step and `--ssu-900`
the lightest. That is why no component needs a dark-mode variant. Two rules follow from it:

1. **Only steps 700–900 are safe as text.** Steps 400–600 fail 4.5:1 in light mode. They
   are for fills, borders and decoration. Hover states go *up* the ramp, never down.
2. **Add every new colour to both blocks**, preserving the inversion.

`--ssu-950` (the footer ground) and the theme-dependent values (`--on-brand`,
`--mark-img`, `--logo-filter`, `--card-bg`, `--card-ring`, `--card-hover-ring`) are set
explicitly in both themes rather than inverted, because they need independent tuning.

### The one invariant that matters

**Never write a rule like `:root[data-theme="dark"] .something { ... }`.** Dark values go
in the token block and nowhere else.

The reason: dark mode has to work with JavaScript disabled, so the token block is
duplicated under `@media (prefers-color-scheme: dark) { :root:not([data-theme]) { … } }`.
A dark rule written *outside* that block silently does not apply on the no-JS path — which
is how the "Join the first cohort" button once shipped at 1.78:1 contrast.

Check both before you push:

```bash
# must print 0
grep -c ':root\[data-theme="dark"\] [^{]' assets/css/style.css

# the two dark blocks must declare the same tokens
python -c "
import re,pathlib
s=pathlib.Path('assets/css/style.css').read_text(encoding='utf-8')
t=lambda b:set(re.findall(r'(--[a-z0-9-]+):',b))
a=s.split(':root[data-theme=\"dark\"] {')[1].split('
}')[0]
b=s.split(':root:not([data-theme]) {')[1].split('
  }')[0]
print('IN SYNC' if t(a)==t(b) else 'DIVERGED: %s'%sorted(t(a)^t(b)))"
```

## Checks before you push

Serve the site (`python -m http.server 8765` in this folder), then:

```bash
cd ../website-source/figure-src
python build.py --check      # the generated blocks are up to date
python check_site.py         # links, anchors, assets (case-sensitive), structure, unused files
python check_behaviour.py    # filter, teasers, lightbox, no-JS, blocked script, focus
python check_hero.py         # contrast of the home-page copy over the photograph
python check_fill.py         # no text capped short of its card, at four widths
```

All four must come back clean. `python snap.py index.html out.png --w 390 --full` takes a
screenshot of any page at any width, in either theme.
