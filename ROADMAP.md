# Solarscribe roadmap

Everything here is client-side or peer-to-peer: no Solarscribe server, no cost to run. Items are in the order they are likely to be built.

## Shipped
- **2.0:** pens that follow pressure (Smooth ink, Pencil, Marker), predicted points, Library, two- and three-finger gestures, palm rejection, Music and Isometric paper, Recently deleted, rotating backups, desktop apps (Windows, macOS, Linux) and an Android app.
- **2.1:** `.solarscribe` files, double-click to open, share a notebook as a link, bundled fonts, About / Help / Privacy pages, Offline note, skip link, search-engine text and structured data.
- **2.1.1:** a tour and seven example notebooks replace the old welcome pages; pen settings rebuilt with menus and switches that match the app; a proper loading screen; the analytics question waits for the app.

- **2.5.4:** the ink-speed window-size switch also re-checks the canvas size periodically.
- **2.5.3:** the ink-speed window-size switch watches the canvas size (more reliable than the window resize event).
- **2.5.2:** ink speed setting (Automatic uses a compatible canvas in large Windows windows to avoid the screen tint), eraser menu fits phones, Style opens its menu after you select ink.
- **2.5.1:** phone toolbar raised, pen settings moved into the pen menu (no extra settings button), per-tool menus (Pen, Highlighter, Text, Eraser, Laser, Style), laser rebuilt as a smooth tapering ribbon with 2 to 8 s fade time.
- **2.5.0:** Samsung-Notes-style phone toolbar (one scrolling row, settings open from the selected tool), Change style for selected items, laser pointer. Browser tests cover the toolbar, popovers, laser fade and restyle with undo.
- **2.4.2:** phone toolbar redesign (slimmer, no hidden controls, green preset, favourites in Pen settings on phones). Browser tests check it at 393 and 360 px wide.
- **2.4.1:** ink drawing restored to exactly the 2.0.1 behaviour (the 2.3.0 Windows canvas change and the 2.3.1 live-tip change caused the twitching and were reverted).
- **2.4.0:** Windows contrast-theme support, WCAG AA contrast fixes, offline-tools indicator, `solarscribe://` desktop links, fixed download names, browser test suite (offline reload, drawing persistence, keyboard, axe-core, forced colors) in CI, winget package submitted for review (pull request microsoft/winget-pkgs#513133; `winget install AdamGhostAwad.Solarscribe` works only after Microsoft's checks pass and it is merged).
- **2.3.1:** smooth-ink tip no longer twitches while drawing with a mouse, أ (alef with hamza) is joined instead of reading as "ء ا".
- **2.3.0:** two-way folder sync between the website and the desktop apps, Windows black-screen hardening (GPU-crash restart, load retry, off-screen window fix, canvas recovery, error screen), safe graphics mode, Arabic scoring fix and a recognition diagnostics command.
- **2.2.1:** QR code sharing for small notebooks, Android opens shared links in the app, ء and آ no longer read as an English S when the Arabic reader offers them.
- **2.2.0:** Arabic and English handwriting recognised together (dots, آ and hamza now stay with their letters), On-device only mode, language choice, landing page, social share image, corrected privacy policy, self-updating Windows installer and Linux AppImage, update notice in the Android app and the other desktop builds.

## Known issues (to fix)
- **Windows theme is broken** (reported). Not reproduced yet. To investigate: the Windows app and the website on Windows, light and dark, "follow the system" mode, high-contrast mode, the title bar and window frame, and the installer. The Windows builds are made by CI and have only been smoke-tested on Linux, so this needs a real Windows 11 run.
- Opening `.solarscribe` files from the Android file manager, and the installed web app's file handler, are untested on real devices.
- Shared links open in the Android app (2.2.1, needs the app reinstalled and a device test). On Windows, macOS and Linux they still open in the website: a browser cannot launch a desktop app from an https link. A `solarscribe://` link is the way to fix that.
- **The app and the website cannot literally share one storage** (each has private browser storage). Folder sync (2.3.0) keeps them in step through a folder. Not available on Android yet; untested against real Drive/OneDrive timing and conflicts.
- The Android back button and on-screen keyboard behaviour in immersive mode have not been checked on a device.
- The PDF page cap (120 pages) and the link size cap (about 30,000 characters) are fixed limits with no setting.

## Needs your testing (2.5.2)
- **Large-window darkening on Windows:** automatic switch above about 1.1 million square pixels of canvas (roughly 1280x860). If it still tints, note the window size and your graphics card (chrome://gpu), and try Ink speed = Compatible. If Compatible makes the pen tip twitch, that is the trade-off we are trying to understand.

## Needs your testing (2.5.1)
- **Match to Samsung Notes:** the menus follow Samsung's documented structure (favourite pens, pen type, thickness, colour wheel). Their exact look could not be viewed from here; send screenshots of the Samsung pen, highlighter and eraser menus to match spacing, icons and order.

## Needs your testing (2.5.0)
- **New phone toolbar and laser on a real phone and a real stylus:** does tap-the-selected-tool feel natural, are the popovers reachable with one hand, is two seconds the right laser fade time (`LASER_LIFE` in `src/utils/laser.ts`).
- **Change style** works on strokes, shapes and text colour. Highlighter strokes ignore pen type. Tell us what else you want it to change (text size, fill, stroke style).

## Needs your testing (2.4.2)
- **Phone toolbar** on a real phone: reach, size of touch targets (the smallest phones, 320 px wide, have swatches of about 21 px), and whether favourite pens in Pen settings feel right.

## Needs your testing (2.3.1)
- **Ink feel:** 2.4.1 matches 2.0.1. Confirm the twitch is gone on your laptop with the mouse and a pen. If black areas return on Windows, try `?safe=1`.
- **أ:** joined by text rule ("ء ا" becomes أ). إ (hamza below) is not handled because alef followed by hamza is a normal word ending.
- If the black screen is a Windows contrast theme (forced colors), tell us: the app has no rules for it yet.

- **Black screen:** the cause could not be reproduced here (the app renders correctly in headless Chromium, dark mode, laptop size). 2.3.0 removes the known risky settings and adds recovery. If it still happens, say exactly when (at launch, after drawing, after sleep, one area or the whole window) and try `?safe=1`.
- **Folder sync** with a real Google Drive/OneDrive folder, two devices, edits and deletions.
- **Arabic** after the scoring fix: send the output of Ctrl+K → "Copy handwriting recognition details" for words that fail.
- **Arabic accuracy:** the dots/آ grouping fix and dot-stroke handling are unit-tested, and the Arabic + English mix is unit-tested with simulated Google replies, but real accuracy against Google could not be measured from the build environment. Tell us which words fail.
- **The mix chooser** picks Arabic or English per line (or per word) with an untuned confidence score. If it picks wrongly, use English only or Arabic only and report the example.
- **Auto-update** is built but unproven until a second release exists: the first 2.2.0 install has nothing newer to update to. Verify it when 2.2.1 ships.
- Phone layouts (393x851, 412x915), the analytics dialog on short screens, and the landing-page screenshots (retake them from the current UI).

## Next
- **winget:** pull request microsoft/winget-pkgs#513133 passed all automated checks (manifest, URLs, policy, malware scan, test installation) and waits for a Microsoft moderator to approve the new package. After it is merged, `winget install AdamGhostAwad.Solarscribe` works; then add a manifest version for each release (or automate it with the winget-releaser action). The manifest uses `InstallerType: nullsoft` (winget's name for NSIS) and schema 1.28.0.
- **Notification system** (plan written: `docs/NOTIFICATIONS-PLAN.md`, nothing built). Opt-in reminders on Android and desktop first, then a no-server announcement file.
0. Android folder sync (needs the Storage Access Framework picker), and a conflict viewer that compares two versions side by side.
1. Real Arabic handwriting benchmark and tuning of the mix chooser.
3. Code signing for Windows and macOS (removes SmartScreen/Gatekeeper warnings and lets macOS update itself).
4. Android: load app updates without reinstalling (a Play Store listing, or bundled-asset live updates).
3b. A manual screen-reader pass (NVDA, VoiceOver, TalkBack): automated checks (axe) and keyboard focus tests pass, but they cannot judge the reading experience.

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

## 8. More ideas that were planned or fit the product
**Writing and drawing**
- Pencil tilt shading and pressure-curve calibration; pen button and eraser-end support; a left-handed mode for palm rejection.
- Ruler, set square and protractor; straight-edge for lines.
- Sticky notes, text boxes that wrap and resize, and math recognition.
- More paper: Cornell, planner, habit tracker, calligraphy guides, with a page-size choice (A4, Letter, square, slides).
- Drag and drop files onto the canvas, paste images from the clipboard, and copy text out of converted handwriting.

**Library and files**
- Folders, tags and notebook cover colours; sort by recent; a "recent pages" strip.
- Export every notebook as a ZIP of PDFs; Markdown export of typed text; print styles.
- Receive files from other apps (share target on the web and Android; "Open with" for PDFs and images).
- Open Solarscribe links in the installed apps: Android App Links (2.2.1) and the desktop `solarscribe://` handler (2.4.0) are built; both need real-device testing.

**Apps**
- Android: themed monochrome icon, splash screen, share-target, back-button handling; Windows ARM and Linux ARM builds; macOS notarization; automatic updates from GitHub Releases.
- Settings page in one place: theme, default pen and paper, language, backup reminders, analytics choice.
- Interface translations and right-to-left layout (recognition already supports Arabic).
- High-contrast and colour-blind-friendly palettes; text size setting.

**Performance and engineering**
- Store each page as its own record (and pictures as blobs) so large notebooks open and save faster; move heavy drawing and recognition off the main thread.
- Subset fonts and load handwriting fonts only when picked (they are all bundled and precached today, about 0.9 MB).
- Put the real-browser test suite (boot, persistence, PDF, offline, gestures, menus, files, share links, loading screen) into the repository and CI, plus a Windows and macOS smoke test.
- Dependabot and a security audit step in CI; a `SECURITY.md`, issue templates and a changelog.
- A stricter Content-Security-Policy review and a check of every network request the apps make.

## Decisions needed from the owner
1. Google OAuth client ID (item 2).
2. Code-signing budget (item 7).
3. Whether to keep the name Solarscribe.
4. What exactly looks wrong with the Windows theme (which app or page, and light or dark).
5. Whether this roadmap should stay public in the repository.
