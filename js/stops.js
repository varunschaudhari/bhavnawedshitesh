// Camera stops — one per page section, in order.
// `panel` is where the text card sits (left/right/center); the 3D view
// nudges the temple to the other side so it isn't hidden behind the card.
// `approach` adds waypoints the camera flies through on its way to a stop
// (used to swing around the temple instead of through it).
export const STOPS = [
  { id: 'hero', pos: [80, 40, 132], target: [0, 33, -14], panel: 'center' },
  {
    id: 'invite',
    pos: [0, 5.2, 77],
    target: [0, 13, 0],
    panel: 'right',
    // glide in through the middle of the gateway, above the toran
    approach: [{ pos: [4, 15, 104], target: [0, 15, -4] }],
  },
  { id: 'couple', pos: [15, 9.5, 47], target: [0, 12.5, 20], panel: 'left' },
  { id: 'haldi', pos: [37, 12, 22], target: [10, 11, 3], panel: 'left' },
  { id: 'muhurat', pos: [38, 24, 16], target: [-2, 32, -37], panel: 'right' },
  { id: 'venue', pos: [0, 100, 112], target: [0, 4, -8], panel: 'right' },
  { id: 'gallery', pos: [-39, 11, -11], target: [-15, 11.5, -22], panel: 'left' },
  { id: 'family', pos: [-34, 21, -88], target: [0, 24, -38], panel: 'center' },
  {
    id: 'rsvp',
    pos: [0, 18, 138],
    target: [0, 22, -12],
    panel: 'left',
    approach: [{ pos: [-98, 42, 24], target: [0, 22, -18] }],
  },
];
