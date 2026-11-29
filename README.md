# भावना ♥ हितेश — 3D Wedding Invitation

A scroll-driven 3D wedding website in the style of a Nagara temple, inspired by
the Shri Ram Mandir. It is built with [three.js](https://threejs.org/) and
needs no build step: plain HTML, CSS and JavaScript modules.

Scrolling down moves the camera through the temple, one stop per section.
The light changes from golden hour, to sunset at the muhurat, to a night lit
by diyas and sky lanterns.

| Stop | Section | Camera |
|---|---|---|
| 0 | Welcome | Aerial view of the temple, golden hour |
| 1 | निमंत्रण / Invitation | On the path, rangoli and diyas in front |
| 2 | वधू-वर / Couple | Singh Dwar with the name plate and marigold torans |
| 3 | हळद / Haldi | Along the garlanded colonnade |
| 4 | मुहूर्त / Muhurat | Shikhara against the sunset, with countdown |
| 5 | विवाहस्थळ / Venue | High aerial view at dusk, with map |
| 6 | क्षणचित्रे / Gallery | Side mandap at dusk |
| 7 | परिवार / Family | Behind the garbhagriha, at night |
| 8 | उपस्थिती / RSVP | Front view at night, with sky lanterns |

## Run locally

ES modules need a web server (opening the file directly won't work):

```bash
python -m http.server 8000
# then open http://localhost:8000
```

## Editing

| What | Where |
|---|---|
| Any text (Marathi and English) | `js/content.js`. Both languages have the same structure; edit the same line in each. |
| RSVP WhatsApp number, event times, map locations | `js/config.js` |
| Background music | `assets/music/mangalashtaka.mp3`; to change it, set `music` in `js/config.js` (see the README in that folder) |
| Couple photos | Put them in `assets/photos/` and list them in `js/config.js` → `photos` |
| Camera positions per section | `js/stops.js` |
| Colours and fonts | Top of `css/style.css` |

**Exact map pins:** the map links search by name. For a precise location,
open the venue in Google Maps, tap **Share → Copy link**, and paste that link
into `mapLink` for the event in `js/config.js`.

## Personalised links

Add `?to=` with a guest's name to show it on the doors and in the invitation
(as "श्री. रा. रा. ‹name›"):

```
https://your-site/?to=Sharma%20Family
https://your-site/?to=राजेश%20काका
```

Other URL options: `?lang=en` opens in English, and `#venue` / `#rsvp` (or any
section id) jumps to that section.

## Deploy (free)

The site is live on GitHub Pages at
<https://varunschaudhari.github.io/bhavnawedshitesh/>
(**Settings → Pages → Deploy from branch → main / root**). Every push to
`main` redeploys it within a minute or two.

The site's own address is written in two places: `siteUrl` in
`js/config.js` (used by the Share button) and the `og:url` / `og:image` tags
in `index.html` (WhatsApp previews need absolute URLs). If you move the site
to another host or a custom domain, update both.

Any other static host also works, for example Netlify Drop: drag the whole
folder onto <https://app.netlify.com/drop>.

## Privacy

As agreed, the phone numbers and home address from the printed card are
**not** shown on the page. The RSVP number in `js/config.js` is used only to
open WhatsApp, but anyone who reads the page source can still find it.

## Performance notes

- The temple is built in code (no model files), so the 3D part downloads in
  a few hundred KB (three.js from jsDelivr).
- On phones it starts at reduced resolution. If any device drops frames, it
  lowers quality further by itself (resolution, then shadows and glow).
- Browsers without WebGL 2 get a gradient background with all the content
  still readable.

## Development preview

`?shot=N` skips the loader and doors and freezes the camera at stop `N`
(fractions such as `?shot=4.5` show the transition). It is useful for
screenshots and for checking camera positions.
