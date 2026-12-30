## What's new in 2.5.4

- The large-window ink switch (Windows) now also re-checks the drawing area's size twice a second, so it adapts whenever you resize or maximise, whatever events the browser sends.

## What's new in 2.5.3

- The ink-speed switch for large Windows windows now follows the size of the drawing area itself (it watches the canvas), so it reacts reliably when you resize or maximise the window. Browser tests for it are now timing-proof.

## What's new in 2.5.2

- **Darkened screen in large windows (Windows):** the ink canvas used the browser's low-latency mode, which on some Windows graphics drivers tints the screen when the window is large. Automatic mode now uses the compatible canvas on Windows in large windows and low latency in smaller ones, and switches as you resize. You can force either in the pen menu or Pen settings → **Ink speed** (Automatic / Fastest / Compatible). This is a workaround for a driver problem I could not reproduce, so please tell me if the tint still appears and which window size it starts at.
- **Eraser menu on phones** is now a card that fits the screen, with a size label and a "Highlighter only" switch.
- **Style** (the icon with a squiggle and a dot) changes the colour, thickness or pen type of ink you have selected. If nothing is selected, tapping it switches to Select and tells you to drag a box around the ink; the style menu then opens by itself.

## What's new in 2.5.1

- **The phone toolbar sits higher.** It floats about 24 px above the bottom edge instead of touching it.
- **No separate pen settings button on phones.** Everything is in the tool you are using: tap the selected **Pen** for favourite pens (add or remove), pen type (Smooth ink, Classic, Pencil, Marker), thickness with a number and a live preview, colours with a colour wheel, ink smoothing, Auto-shape, Palm rejection, two-finger undo and scribble-to-erase. **Text** holds handwriting-to-text (auto-convert, font, language, online or on-device, offline tools). **Eraser** gained "Highlighter only". **Laser** has colour and fade time.
- **A better laser pointer.** It is now one smooth glowing ribbon that tapers as it fades (it looked like joined dots before), and it lasts 4 seconds. You can set 2 to 8 seconds.
- The brush icon at the end of the row is **Change style**: select ink first, then change its colour, thickness or pen type.

## What's new in 2.5.0

- **A new phone toolbar, like Samsung Notes.** One slim row (about 38 px) that scrolls sideways, with arrow buttons at its edges so it is obvious there is more. Tap a tool to select it; **tap the selected tool again to open its settings**: the pen opens pen type, colours (with green), and thickness; the highlighter and text open colours; the laser opens its colours; the eraser and shapes open theirs. Image, group, style and the full settings sit at the end of the row.
- **Change style.** Select items, tap Style (the brush icon), and change their colour, thickness or pen type. Each change is one undo step.
- **Laser pointer** (tool 8 on desktop, or the last tool before Image on phones). Draw to point at something; the line glows, fades after about two seconds, and is never saved.
- Desktop keeps its toolbar and gains the Laser tool and a Style button.

## What's new in 2.4.2

- **A better phone toolbar.** It is about a fifth slimmer (68 px instead of 86 px on a 393 px screen). Nothing hides behind a sideways scroll any more: image insert, group and pen settings moved up next to the tools, and the three pen sizes now sit beside the colours.
- **Green is a preset.** The palette is now black, red, orange, yellow, green, blue, purple, pink. Cyan replaces nothing you drew; it is still available from the custom colour picker.
- **Favourite pens on phones** moved into Pen settings (the slider icon), because the toolbar has no room for them. Desktop is unchanged.

## What's new in 2.4.1

- **Ink is back to how it felt in 2.0.** The pen and mouse drawing code is again identical to version 2.0.1. Two earlier changes made the stroke edge and tip twitch while writing, so they were removed: the Windows setting that turned off the low-latency canvas (added in 2.3.0), and the live-tip change (2.3.1). Pen prediction works for every input again.
- If you ever see black or flickering areas, safe graphics mode (`?safe=1`, or Ctrl+K → Safe graphics mode) still turns the low-latency canvas off.

## What's new in 2.4.0

- **Windows contrast themes:** colour swatches and the selected tool stay visible when Windows high contrast / contrast themes are on.
- **Readability:** muted text in the light theme and the page count in the sidebar now meet WCAG AA contrast (checked with axe-core on every page, light and dark).
- **Offline status:** Settings → Handwriting recognition shows whether the offline tools are downloaded, with a Download button.
- **Desktop links:** "Copy link for the desktop app" in the Export menu makes a `solarscribe://` link that opens a shared notebook in the Windows, macOS or Linux app (it asks before importing).
- **Fixed download names:** every release also carries copies without the version number (for example `Solarscribe-Setup-win-x64.exe`), so one link always gets the latest. 
- **Quality:** browser tests for offline reload, drawing persistence, keyboard focus, accessibility and contrast themes now run on every change.

## What's new in 2.3.1

- **Smoother mouse ink:** the tip of a Smooth ink stroke no longer twitches while you draw. It stays round and steady while the pen is down and tapers when you lift. The browser's guessed mouse positions are no longer drawn.
- **أ:** an alef with hamza above no longer comes back as "ء ا".

## What's new in 2.3.0

- **Sync between devices:** Export menu → "Sync notebooks with a folder". Pick a folder that Google Drive, OneDrive, iCloud or Syncthing keeps in step, and the website and the desktop apps share the same notebooks. Nothing is uploaded by Solarscribe. If both sides changed a notebook, you get both versions (the other one is added as "(other device)"), never an overwrite. Needs Chrome or Edge, or the desktop app; the Android app cannot pick a folder yet.
- **Black screen fixes for Windows:** the desktop app restarts itself once with software rendering if the graphics driver crashes, retries a failed load, recovers a crashed page, and no longer opens off-screen after a monitor is unplugged. The website no longer uses the low-latency canvas hint on Windows, redraws after the graphics driver resets, and shows a recovery screen (reload, safe graphics mode, save a copy of your notebooks) instead of a blank window.
- **Safe graphics mode:** add `?safe=1` to the web address, or use Ctrl+K → "Safe graphics mode". The desktop app starts in it with `--safe-graphics`.
- **Arabic:** the Arabic and English chooser no longer favours English junk over a real Arabic reading. Ctrl+K → "Copy handwriting recognition details" copies what each reader returned, so problem words can be diagnosed.

## What's new in 2.2.1

- **QR codes:** "Share notebook as QR code" (Export menu or Ctrl+K) shows a code anyone can scan to import a small notebook. Large notebooks are too big for a QR code and fall back to the link or a file.
- **Links open in the app (Android):** tapping a shared-notebook link now opens Solarscribe instead of the browser, after you install this version. The apps still import only after you confirm.
- **ء and آ:** when the English reader sees a lone hamza or madda as an "S", the Arabic reading is used.

## What's new in 2.2.0

- **Arabic handwriting fixed:** dots, the madda on آ, hamza and the dot of an "i" were being split off from their letters and lost. They now stay with their line, and dots are sent to the recogniser as real strokes.
- **Arabic and English together:** the new default reads both at once, whichever you write. English-only and Arabic-only are still in Settings → Handwriting recognition. On-device only keeps handwriting off the internet entirely.
- **Updates:** the Windows installer and the Linux AppImage now update themselves (they ask you to restart). The portable exe, `.deb` and macOS app, and the Android app, tell you when a new version is out and open the download page, because they cannot replace themselves. The website always updates itself.
- **Also:** new landing page at `/welcome.html`, a social share image, a corrected privacy policy, an analytics dialog that fits small screens, offline tools that retry and show progress, and Arabic-aware text direction on the canvas.

## What's new in 2.1.1

- **A real introduction:** the old welcome pages are replaced by a six-page tour of every feature plus seven example notebooks (class notes, meeting notes, sketching, planner, maths, music). Existing users can add them from the command palette: "Add the tour and example notebooks".
- **Pen settings:** rebuilt in sections, with menus and switches that match the rest of the app (the font menu previews each font). The text bar uses the same menus.
- **Loading:** a branded loading screen instead of plain text on a white page; the analytics question now waits until the app is on screen.

## What's new in 2.1

- **`.solarscribe` files:** save a notebook (or everything) as one file, with pictures and PDFs stored properly instead of bloated text. Double-click a `.solarscribe` file in Windows, macOS, Linux or Android, or in the installed web app, and it opens in Solarscribe.
- **Share without a server:** "Share notebook link" puts the whole notebook inside a link; opening it asks before adding it as a new notebook. Notebooks with pictures or PDFs are shared as a file instead.
- **Fixes:** every text and handwriting font now ships inside the app (no Google Fonts), so they always look right and work offline. The Android icon now fills its whole shape.
- **Polish:** About, Help and Privacy pages, an Offline note, a skip-to-canvas link, a tip for syncing through a Drive or iCloud folder, and readable text for search engines.

## What's new in 2.0

- **Ink that feels real:** Smooth ink, Pencil and Marker pens that follow pressure and speed, tapered strokes, and predicted points so ink keeps up with the pen. Classic pen is still there (pen settings).
- **Library:** a shelf of notebooks with page covers, search and pinning (press **L**).
- **Gestures:** two-finger tap to undo, three-finger tap to redo, plus palm rejection while the pen is near.
- **Paper:** new Music staves and Isometric dot backgrounds.
- **Safer notes:** Recently deleted (30 days), three rotating backup copies, resumable folder backup.
- **Real apps** for Windows, macOS, Linux and Android: full screen, no browser frame, offline, no analytics.

## Install

| Platform | File | Notes |
|---|---|---|
| Windows | `Solarscribe-Setup-…-win-x64.exe` (installer) or `Solarscribe-Portable-…-win-x64.exe` (no install) | Not code-signed yet: if SmartScreen warns, choose **More info → Run anyway**. |
| macOS | `Solarscribe-…-mac-universal.dmg` (Apple Silicon and Intel) | Not notarized yet: right-click the app → **Open** the first time. If macOS says it is damaged, run `xattr -dr com.apple.quarantine /Applications/Solarscribe.app`. |
| Linux | `.AppImage` (any distro) or `.deb` (Debian/Ubuntu) | AppImage: `chmod +x` it, then run. |
| Android | `Solarscribe-…-android.apk` | Allow installs from your browser or file manager when asked. Android 7.0 or newer. |

All apps open full screen without a browser frame, work offline, and keep notes on the device. Move notes from the website with **Export → Back up everything**, then **Restore backup** in the app. Check downloads against `SHA256SUMS.txt`.
