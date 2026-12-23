<div align="center">

<img src="public/icons/icon-192.png" width="96" alt="Solarscribe logo" />

# Solarscribe

**Handwriting notes on an infinite canvas. Free, private, and right in your browser.**

### [Open Solarscribe →](https://solarscribe.vercel.app)

No account. No install. Your notes stay on your device.

</div>

---

## What you can do

- **Write naturally** with Apple Pencil, a stylus, your finger or a mouse
- **Zoom and pan forever** on an infinite canvas (pinch, `Ctrl` + scroll, or hold `Space` and drag)
- **Pens, highlighter and eraser**, plus a favourites bar for the pens you use most
- **Draw clean shapes**: hold your pen still at the end of a line or circle and it snaps into place
- **Samsung-Notes-style tools:** a scrolling phone toolbar whose settings open from the selected tool, **Change style** for selected ink, and a fading **laser pointer**
- **Share small notebooks as a link or a QR code**, no server involved
- **Sync between devices through a folder you choose** (Drive, OneDrive, iCloud, Syncthing); nothing is uploaded by Solarscribe, conflicts keep both versions
- **Turn handwriting into text**, in English and Arabic, even mixed in the same note
- **Organise** with notebooks and pages, and import **PDFs** or **images** to write on
- **Make it yours** with colours, grid patterns, your own background photo, and light or dark themes
- **Find anything fast** with the command palette (`Ctrl` / `⌘` + `K`)

## Seasonal theme

From 1 December to the end of 7 January there is an optional Christmas theme. It is off until you switch it on (Themes menu → **Christmas theme**, or `Ctrl` / `⌘` + `K` → **Christmas theme: on / off**). When on it gives a green Solar theme (light and dark), falling snow, twinkling string lights, a Christmas icon and festive mouse cursors; switching it off puts the normal icon and cursors back. It also switches itself off at midnight on 8 January. The snow fades out while you draw and is off when your device asks for reduced motion or data saving.

## Install it as an app

Solarscribe works like a normal app once installed.

- **Phone or tablet:** open the site, then use *Share → Add to Home Screen* (iPhone and iPad) or the browser menu's *Install app* (Android).
- **Computer:** in Chrome or Edge, click the install icon at the right of the address bar.

## Works offline

After your first visit, Solarscribe opens with no internet. Drawing, shapes and notebooks always work offline. For handwriting-to-text and PDF import offline, press `Ctrl` / `⌘` + `K` and run **Download offline tools**, once, while online. It also downloads by itself on good Wi-Fi.

## Your privacy

- Notebooks are saved **only on your device**. There is no account and no server copy.
- Handwriting-to-text (English and Arabic, chosen in Settings) sends only the strokes you convert to Google's recogniser, and only in the default "online first" mode while you are online. Choose **On-device only** to keep everything on your device. PDF import can fall back to PDF.js from cdnjs if the bundled copy fails to load.
- Visit statistics are optional: a cookie-free page-visit counter runs on Vercel, and Google Analytics loads **only if you tap Allow** (never when your browser sends Do Not Track or Global Privacy Control). Your notes are never sent to either. To change your answer, clear this site's data in your browser.
- If you open Solarscribe in two tabs, the older tab stops saving so one tab can't overwrite the other.

## Tips

| Do this | To get this |
| --- | --- |
| Hold the pen still after a stroke | Shape snaps to a perfect line, circle or rectangle |
| Scribble over writing | Erases it (turn on *Scribble to erase* in pen settings) |
| Hold a favourite pen slot | Saves your current pen there |
| `Ctrl` / `⌘` + `K` | Opens every command |

---

<details>
<summary><b>For developers</b></summary>

<br>

Built with React, TypeScript, Vite and Tailwind. It's a static site, so it can be hosted anywhere.

```bash
npm install
npm run dev      # local preview at http://localhost:3000
npm run build    # production files in dist/
npm test         # unit tests (geometry, storage, import validation)
npm run check    # type check + tests + build (the same steps CI runs)
```

**Deploy to Surge:** run `npm run deploy:surge` (builds, then uploads the `dist` folder; `public/CNAME` sets the domain). Always upload the built `dist` folder, never the project root: the root `index.html` points at `src/main.tsx`, which browsers cannot run, so the page stays blank. If a page stays dark after an earlier bad upload, clear the site's data once (browser settings → Site data) so the old service worker is dropped.

**Hosting:** on Vercel, import the repository with the **Vite** preset, build command `npm run build`, output directory `dist`. Any other static host works by uploading the `dist` folder.

**Offline files:** the service worker (`public/sw.js`) gets a new version number and the list of built files on every `npm run build`, so you never bump a version by hand. The PDF and handwriting tools in `public/vendor/` are downloaded only when the user runs *Download offline tools*.

**Code layout:** `src/App.tsx` (canvas and state), `src/components/` (interface), `src/utils/` (drawing, storage, recognition, offline tools), `public/` (icons, manifest, service worker, offline files).

</details>

---

## Roadmap

Planned next:

- **Menu animations that grow out of their button.** For example, the pen settings menu will open from the bottom toolbar's pen-settings button (and close back into it), instead of just fading in. The same idea for the other menus, anchored to the button that opened them.

## Roadmap

See [ROADMAP.md](ROADMAP.md) for what is shipped and what is planned, including audio and video.

## License

Solarscribe is **all rights reserved**. The source is visible on GitHub so it can be read, but nobody may copy, fork for use, host, modify, redistribute or run it without the author's written permission. People may use the official website and the official apps for themselves. See [LICENSE](LICENSE) and [TRADEMARKS.md](TRADEMARKS.md). Third-party components keep their own licenses ([THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)).

© 2026 AdamGhostAwad. All rights reserved.

## Download the apps

Windows (`.exe`), macOS (`.dmg`), Linux (`.AppImage`, `.deb`) and Android (`.apk`) builds are attached to every [GitHub release](../../releases).

**Windows black screen / graphics problems:** the desktop app falls back to software rendering after a graphics-driver crash (or start it with `--safe-graphics`); on the website add `?safe=1` to the address.

**Fixed download links** (always the latest release): `https://github.com/AdamGhostAwad/SolarScribe/releases/latest/download/Solarscribe-Setup-win-x64.exe`, `Solarscribe-Portable-win-x64.exe`, `Solarscribe-mac-universal.dmg`, `Solarscribe-linux-x86_64.AppImage`, `Solarscribe-linux-amd64.deb`, `Solarscribe-android.apk`. A `solarscribe://open#data=...` link (Export menu → Copy link for the desktop app) opens a shared notebook in the desktop apps.

**Links:** on Android, shared-notebook links open in the app (Android App Links, verified by `public/.well-known/assetlinks.json` and the release signing key). On desktop they open in the website, because a browser cannot launch a desktop app from an https link.

**Updates:** the website updates itself. The Windows installer and Linux AppImage download updates in the background and ask you to restart (`electron-updater`, using `latest*.yml` files attached to each release). The portable exe, `.deb`, the unsigned macOS app and the Android APK cannot replace themselves, so they show a notice with a link to the release page. Silent updates on macOS need code signing; on Android they need a store listing. Pushing a tag like `v2.0.0` builds and publishes them (`.github/workflows/release.yml`). The desktop shell lives in `desktop/` (Electron) and the Android shell in `android/` (Capacitor); both load the same web build and contain no analytics.
