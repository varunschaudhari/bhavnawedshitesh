// ─────────────────────────────────────────────────────────────
//  Site settings — edit these values, no other code changes needed.
// ─────────────────────────────────────────────────────────────

export const CONFIG = {
  // WhatsApp number that receives RSVPs (country code + number, digits only).
  // It is never displayed on the page, but it is visible in the page source.
  whatsappNumber: '917738798258',

  // Background music. Put your MP3 at this path. If the file is missing,
  // the music button simply stays hidden.
  music: 'assets/music/mangalashtaka.mp3',

  // Couple photos for the gallery, shown in this order.
  // If this list is empty, decorated placeholder frames are shown instead.
  photos: [
    'assets/photos/01.jpg',
    'assets/photos/02.jpg',
    'assets/photos/03.jpg',
    'assets/photos/04.jpg',
    'assets/photos/05.jpg',
    'assets/photos/06.jpg',
    'assets/photos/07.jpg',
  ],

  events: {
    haldi: {
      start: '2026-12-29T17:00:00+05:30',
      durationMinutes: 180,
      // Text used for Google Maps search / directions. Replace with an exact
      // Google Maps share link in `mapLink` for a precise pin.
      mapQuery: 'Mali Samaj Hall, Ramdaswadi, Kalyan West, Maharashtra 421301',
      mapLink: '',
    },
    wedding: {
      start: '2026-12-30T17:54:00+05:30',
      durationMinutes: 240,
      mapQuery: 'Balaji Lawn, Adharwadi, Kalyan West, Maharashtra',
      mapLink: '',
    },
  },

  // Public URL of the site once deployed (used by the Share button).
  // Leave empty to share whatever URL the guest is on.
  siteUrl: 'https://bhavnawedshitesh.foreverstory.in/',
};
