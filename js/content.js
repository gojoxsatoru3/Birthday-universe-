/* =========================================================
   BIRTHDAY UNIVERSE — js/content.js   (NEW FILE)
   The ONE place to edit words, names and settings.
   You never need to touch the 3D code to change a message.
   ========================================================= */

/* Change this number every time you upload a new version.
   It is shown on the loading screen and in the ?debug box, so you can
   instantly tell whether your phone is running the NEW files or an old
   copy remembered by the browser. */
export const BUILD = 'v5-cinematic';

/* ---------- Music ---------- */
export const MUSIC = {
  /* Optional: put your own licensed song at assets/audio/theme.mp3 and set the
     path here. If the file is missing, the website plays its own built-in
     ambient music instead (made by code, so there is nothing to license). */
  file: 'assets/audio/theme.mp3',
  defaultVolume: 0.5,
};

/* ---------- Texts shown when visitors tap special objects ---------- */
export const INTERACTIONS = {
  gojo: {
    title: 'Hello there',
    text: 'Welcome to the universe made for you. Stay close, there is a lot to see.',
  },
  memoryBook: {
    title: 'The Book of Memories',
    text: 'Its pages turn by themselves. Every page is a moment worth keeping. Write your own special memory here later.',
  },
  chest: {
    title: 'A treasure chest',
    text: 'Inside there is no gold, only a promise: this year will be full of good surprises.',
  },
  portal: {
    title: 'The Gateway',
    text: 'The gateway hums. Keep scrolling and you will pass right through it.',
  },
  armillary: {
    title: 'The Sphere of Years',
    text: 'Each ring is a year, and they are all turning for you today.',
  },
  moon: {
    title: 'The quiet moon',
    text: 'Even the moon came to celebrate. It never says anything, but it never leaves either.',
  },
  crystal: {
    title: 'A wish crystal',
    text: 'You found one. Collect all five to unlock a hidden message.',
  },
  secret: {
    title: 'Hidden message unlocked',
    text: 'You found every crystal! Your hidden message goes here. Edit it in js/content.js.',
  },
};

export const CRYSTAL_GOAL = 5;

/* ---------- Future pages (not built yet) ----------
   Set enabled: true only when the page file really exists.
   The navigation bar shows only enabled pages, so there are no dead links. */
export const PAGES = [
  { id: 'games',  label: 'Games',  href: 'games.html',  enabled: false },
  { id: 'bot',    label: 'Ask',    href: 'bot.html',    enabled: false },
  { id: 'wishes', label: 'Wishes', href: 'wishes.html', enabled: false },
];
