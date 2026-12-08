# Thinkers in Wood

Sixteen kokeshi of philosophers, scientists and artists, to turn in the browser and download as 3D models. This repo
is the website: the collection is its home page, and two painted pages live beside it.

| Path | Page |
|---|---|
| `/` | Thinkers in Wood, the kokeshi collection |
| `/ramayana/` | Ramayana, retold: a scroll-driven story in five painted scenes |
| `/portfolio/` | A brand designer's portfolio template, in the same painted style |
| `/homeward/` | Homeward: a peer-to-peer siren for missing children and older people, on a 3D map |

`kokeshi/` is a collection of sixteen kokeshi, the turned wooden dolls of northern Japan, of philosophers,
scientists and artists: Socrates, Confucius, Laozi, Marcus Aurelius, Rumi, Leonardo, Shakespeare, Descartes, Kant,
Mozart, Nietzsche, Marie Curie, Tesla, Van Gogh, Gandhi and Ada Lovelace. Every doll is built in code with three.js
(`kokeshi/src/kokeshi.js`): a lathe-turned body with the traditional red and green rings, a painted face, and the
details that make it someone (beard, hair, hat, spectacles, collar, something held) with a robe patterned from their
own work. What each detail stands for is listed in `kokeshi/src/dolls.js` and on the page.

![The collection](shots/kokeshi/collection.jpg)

Each doll downloads as **GLB** (web, Blender, Unity; metres), **USDZ** (AR on iPhone and iPad) and **STL** (3D printing;
millimetres), all about 16 cm tall. The files are made from the page itself and kept in `kokeshi/public/models`:

```bash
npm run kokeshi:build
```

```bash
npm run kokeshi:export
```

The exporter loads each GLB back and measures it before writing the next. The collection keeps to historical figures:
the likenesses are interpretations of how each has long been portrayed.

## Homeward: a siren for missing neighbours

`homeward/` is a phone web app for finding a missing child or older person fast, with the people already nearby.
Whoever is looking for someone sounds a siren: every phone with Homeward open within the radius they choose (0.5 to
10 km) wails and shows the person's photo, clothing, needs, distance and direction. Neighbours can then:

- **search together** on a shared grid laid over the map, taking blocks and marking them clear so nobody doubles up;
- **report a sighting** with place, time, how sure they are, which way the person was going and an optional photo;
- **message** everyone searching;
- **report a fake alert** (three reports silence it).

The family marks the person found (everyone gets the good news, and the photo and details are deleted from every
phone), renews the alert, or withdraws it. A **practice drill** plays the whole thing with illustrated, pretend people
and sends nothing.

![The map, a siren, the search grid](shots/homeward/search.jpg)

**No server.** Phones find each other through public Nostr relays ([Trystero](https://github.com/dmotz/trystero)) and
then talk directly over WebRTC. Each phone joins the rooms for the ~20 km map squares around it, and every record is
passed on from phone to phone (up to three hops), so it also reaches people who connect later. Every record is signed
with the phone's own key (ECDSA P-256), so only the person who raised an alert can close it. Your position is shared
roughly (about 500 m) so neighbours can be counted, and exactly only while you are searching.

**The map** is OpenStreetMap through [OpenFreeMap](https://openfreemap.org) (no key needed), drawn by MapLibre GL in a
bright game-map palette with 3D buildings and a sky that turns to night after 7 pm. The figures, beacons and rings are
three.js inside the same WebGL scene.

```bash
npm run homeward:dev
```

That serves it on port 5413. Add `?as=2` to a second tab to play a second neighbour on the same computer, and
`?at=51.508,-0.128` to place yourself without GPS. It is built into `/homeward/` by `npm run build`.

**Limits.** A browser can only sound the siren while Homeward is open or in the background; a closed web app cannot be
woken without a push server. It never replaces calling the emergency services, and the app says so at every step.

## Build and deploy

```bash
npm install
```

```bash
npm run build
```

`dist/` then holds the whole site: the collection at the top, `dist/ramayana/` and `dist/portfolio/` beside it.
`npm run dev` serves the collection from source. On Vercel, `vercel.json` sets the build command, the output folder,
trailing slashes and the models' content types, and sends the old `/kokeshi/` address to `/`.

## The website: Ramayana, retold

`site/` is a separate scroll-driven page that walks the story in five painted 3D scenes: an ashoka tree in flower, a
peepal leaf carrying Rama's vow, the lotus pond at Pampa (move the mouse to stir it), Hanuman's message on the floor of
the Ashoka grove, and the lamps of Ayodhya on the night of the return. A notes drawer tells the tale behind each scene.
Every picture is painted in code (`site/src/paint.js`); a gust of leaves carries one scene into the next, and a light
brush filter goes over the whole.

![The ashoka tree](shots/site/hero.jpg)

```bash
npm run site:build
```

The page is then in `site/dist`; `npm run site:dev` serves it from source on port 5410. It is also built into `/ramayana/` by `npm run build`.

## A brand designer's portfolio, in the same style

`portfolio/` is a template portfolio built on the same painter as the Ramayana site: a tree in pink and lilac bloom
with stickers and an availability badge, project cards floating in the sky (scroll to bring each forward, open its
case study), a manifesto under water you can stir, a studio notebook page, and a contact scene. The name, projects,
links and every line of copy are in `portfolio/src/content.js`; the four projects there are invented samples.

![Project cards](shots/portfolio/work.jpg)

```bash
npm run portfolio:build
```

The page is then in `portfolio/dist`; `npm run portfolio:dev` serves it from source on port 5411. It is also built into `/portfolio/` by `npm run build`.

## A Blender model of Rama

`models/rama/` holds a separate, more detailed character: a rigged and textured Rama for Blender (`rama.blend`) and
for engines (`rama.glb`), with the script that builds it. See [models/rama/README.md](models/rama/README.md).

## Credits

Code MIT. Models and pictures CC0 1.0. Every part and its source is in [LICENCE-NOTES.md](LICENCE-NOTES.md).
