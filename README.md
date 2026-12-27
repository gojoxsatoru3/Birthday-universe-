# Birthday Universe

A cinematic, interactive 3D birthday journey. Pure HTML, CSS and JavaScript with Three.js (loaded from a CDN). No build step, no accounts, no paid services. Hosted free on GitHub Pages.

Live site: https://gojoxsatoru3.github.io/Birthday-universe-/

## Folder layout

```
index.html            the page (loading screen, nav bar, camera buttons, chapters)
Gojo.glb              the character model (must stay in this root folder)
css/base.css          all styling
js/
  main.js             starts everything, renders each frame, quality detection
  content.js          ALL texts, the build number, music setting, future pages list
  universe.js         builds the world and connects every part together
  camera.js           the cinematic route + where landmarks are + collision safety
  controls.js         visitor camera controls (drag, pinch, buttons, keys)
  interact.js         taps on 3D objects, discovery card, hint rings
  audio.js            music (built-in ambient or your own file) and sound effects
  ui.js               nav bar buttons, settings, camera panel
  gojo.js             Gojo: loading, materials, stations, animation choices
  poses.js            procedural poses (sit, fly, wave, cheer, breathe, look)
  castle.js           the dark Gothic citadel
  islands.js          islands, cliffs, ruins, waterfalls
  flora.js            procedural trees, bushes, grass
  crystals.js         mineral crystal formations
  props.js            books, clocks, gifts, chest, armillary sphere, debris
  portal.js           the portal, chamber temple, finale
  cosmos.js           sky, stars, galaxies, planets, clouds, dust
  textures.js         every texture, drawn by code (no image files)
  materials.js        reflections, depth fog, anti-tiling, baked shading
  effects.js          particles and glows
  post.js             bloom, colour grade, vignette, grain
  geo.js              small shared helpers
```

## Changing words and settings (no 3D knowledge needed)

Open `js/content.js`. Messages shown when visitors tap objects, the hidden message, the music file name and the build number are all there.

**Every time you upload new files, change `?v=6` to the next number in `index.html`** (it appears in the import map, in the stylesheet line and in the script line). This forces browsers to fetch the new files instead of an old remembered copy. Also change `BUILD` in `js/content.js`.

## Adding your own music

Put a song you have the right to use at `assets/audio/theme.mp3`. If that file exists the site plays it; if not, the site plays its own built-in ambient music. Music never starts until a visitor taps the music button.

## Future pages (architecture, not built yet)

Each future page is a SEPARATE html file that shares the same stylesheet and top bar. They do not load the 3D world, so they cannot break it and they load fast.

```
games.html    birthday mini-games         + js/pages/games.js
bot.html      friendly birthday assistant + js/pages/bot.js
wishes.html   wishes experience           + js/pages/wishes.js
gallery.html  photos and memories         + js/pages/gallery.js
```

To switch a page on: create the file, then set `enabled: true` for it in `PAGES` inside `js/content.js`. The nav bar only shows pages that are enabled, so there are never dead links.

**Assistant page: free approaches and honest limits (checked against Cloudflare's published pricing)**
1. *Scripted bot (recommended first)*: a friendly character that answers from a list of prepared replies and simple keyword matching, running entirely in the browser. Free, private, works offline, no hosting needed. It cannot answer open questions.
2. *Cloudflare Workers AI*: a free tier of 10,000 "Neurons" per day (resets 00:00 UTC), with no credit card needed for the free plan. Some larger models need the paid plan. It needs a small Worker (a few lines of server code) to hold the API key, because a key placed in the web page would be visible to everyone. Visitors' messages would be sent to Cloudflare, so say so on the page. Check current limits before relying on it.
3. *A model running inside the browser (WebGPU)*: nothing leaves the visitor's device, but it needs a very large first download and a capable device. Not suitable for most tablets or phones.

## Browser testing checklist

Open the site with `?debug` at the end of the link and keep the small box visible.

1. Loading screen says `page build v6-phase1`; the debug box says `build: v6-phase1`. If either shows an older name, the browser is using old files (see "Changing words" above).
2. Debug box: `quality` shows low / medium / high. Try `?quality=high` and `?quality=low` and compare.
3. Scroll slowly through all 9 chapters. The camera should pass close to the castle gate (chapter IV) and the waterfall (chapter V). Note any chapter where something looks black, missing or clipped.
4. Gojo: chapter II he walks out from the arch (real walk clip), stops and lifts his right arm a little. III and VI he floats beside you. IV he stands on the road at the castle gate. V he stands on the ledge beside the waterfall. IX he stands on the pedestal. Look closely at his NECK from several camera angles and tell me if it still looks broken.
5. Tap Gojo: he lifts his arm and a card appears. Close it with X or Esc.
6. Tap the big book (III), the chest (V), the armillary sphere (III), the portal (VIII), the moon. Tap the five rings in the crystal field (VI).
7. Camera: drag sideways, pinch, use the camera panel buttons, press reset. Wait a few seconds: the view should drift back.
8. Music: nothing plays until you tap the music button. Test volume, mute, pause.
9. Settings: change quality (page reloads), reduced-motion device setting.
10. If anything looks wrong add `?safe` and compare. Test a movement with `?pose=walk` (also gesture, lean).
11. Gojo's red and blue particles: Settings panel checkbox, the P key, or `?fx=0` / `?fx=1` on the link.
12. Open `verify.html` on your site to check that the JavaScript files on GitHub are the ones I made.
