# Solarscribe roadmap

Everything here is client-side or peer-to-peer: no Solarscribe server, no cost to run. Items are in the order they are likely to be built.

## Shipped
- **2.0:** pens that follow pressure (Smooth ink, Pencil, Marker), predicted points, Library, two- and three-finger gestures, palm rejection, Music and Isometric paper, Recently deleted, rotating backups, desktop apps (Windows, macOS, Linux) and an Android app.
- **2.1:** `.solarscribe` files, double-click to open, share a notebook as a link, bundled fonts, About / Help / Privacy pages, Offline note, skip link, search-engine text and structured data.
- **2.1.1:** a tour and seven example notebooks replace the old welcome pages; pen settings rebuilt with menus and switches that match the app; a proper loading screen; the analytics question waits for the app.

## 1. Insert audio and video files *(new)*
Put sound and video on the canvas next to the handwriting.

- **Insert:** a new toolbar button to add an audio or video file. Each becomes a movable, resizable item on the page: an audio chip (play, scrub, time) or a video with a poster frame and controls.
- **Record:** record a voice note straight onto the page with the microphone (MediaRecorder), with a level meter and a waveform.
- **Storage:** media is kept as files in IndexedDB, not inside the notebook text, so notebooks stay fast. Warn at roughly 50 MB per file and when the device is running low (`navigator.storage.estimate()`).
- **Files:** `.solarscribe` carries media in `assets/` (the format already supports assets, so older files keep working; older apps will show a placeholder).
- **Sharing:** links cannot carry media, so notebooks with audio or video are shared as a file, as notebooks with pictures are today. PDF and PNG export show the poster frame or an icon with the file name.
- **Apps:** Electron needs the microphone permission; Android needs `RECORD_AUDIO` and a file picker for media; check autoplay rules on iOS Safari.
- **Later:** synced recording (tap a stroke to jump to what was being said when it was written).
- **Tests:** insert, play, resize, undo/redo, export and re-open a file, deleting frees storage, large-file warning.

## 2. Cloud sync and sharing through the user's own Google Drive *(needs a Google OAuth client ID)*
- Google Identity Services plus the Drive REST API from the browser, no backend.
- `drive.appdata`: silent sync of notebooks to a hidden app folder. `drive.file`: upload big `.solarscribe` files to the user's own Drive, make them "anyone with the link", and open them from a clean Solarscribe link.
- Website and installed web app only: Google blocks sign-in inside the desktop and Android apps' embedded web views. Those apps keep using the folder-backup tip (Drive, iCloud, OneDrive or Dropbox folder).
- Needs: you create the OAuth client in Google Cloud Console; a privacy-page update; conflict handling (newest edit wins per page, with a banner).

## 3. Live collaboration (future milestone)
- Yjs (CRDT) over WebRTC (`y-webrtc` or `trystero`): share a room link and draw together with live cursors, no database or WebSocket hosting.
- Decide: which public relay or signalling service to rely on, and the privacy wording for it.

## 4. Getting started and everyday feel
- Interactive first-run coach marks (pen, page bar, command palette, save status), replayable from a "?" button.
- Template gallery on "new notebook": Blank, Cornell, Grid, Dot grid, Whiteboard, Meeting notes.
- Calmer toolbar: group rarely used tools under "More", bottom sheet on phones, contextual pen and text bars.
- Lasso select (move, resize, rotate); Cornell-notes paper.
- Local version history: the last 20 snapshots per page with a scrubber.
- Share as image with an optional "Made with Solarscribe" watermark.
- Quick capture: a floating minimal canvas.

## 5. Export
- Annotated PDF export that keeps the original PDF text (flattened, and layered as PDF annotations).
- SVG export of a page, and PNG at 2x / 3x.

## 6. Accessibility and quality
- Accessible text mirror of a page (strokes, text boxes) and a keyboard drawing fallback.
- WCAG 2.2 AA audit with axe-core and Lighthouse, especially dark-theme contrast.
- Friendly "something went wrong, your notes are safe" screen with a copyable error ID.
- Core Web Vitals (LCP, INP, CLS) in the opt-in analytics.
- Test on real hardware: iPad with Apple Pencil, a mid-range Android phone, Windows 11 and macOS.

## 7. Distribution and brand
- Code-sign the Windows and macOS apps (removes the SmartScreen and Gatekeeper warnings); automatic app updates; optional Microsoft Store and Play Store listings.
- Name disambiguation: "not affiliated with any solar company" is on the site; consider a distinct domain or name, a Wikidata entry, and alerts for misattribution.
- Handwriting search across notebooks (needs a reliable on-device recognizer first).

## Decisions needed from the owner
1. Google OAuth client ID (item 2).
2. Code-signing budget (item 7).
3. Whether to keep the name Solarscribe.
