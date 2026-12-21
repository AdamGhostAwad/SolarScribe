# Notification system plan

Status: **plan only, nothing built.** Goal: occasional, useful, opt-in notifications for the website (installed PWA), the Android app and the desktop apps, without accounts, without tracking, and without breaking the local-first promise.

## Principles
1. **Off until the user turns it on.** One clear switch in Settings ("Reminders and news"), never a permission prompt on first launch. Ask for the browser or system permission only when the switch is turned on.
2. **No accounts, no user database.** We never store who installed the app or any device address.
3. **Rare.** At most one announcement a month, plus reminders the user set themselves. Quiet hours (22:00 to 08:00 local). A visible "turn off" in every notification's settings.
4. **Honest and local.** Content comes from a public file; the privacy page says what is fetched and that GitHub or Vercel sees an IP address and nothing else.
5. **Everything works if notifications are off or blocked.**

## Two kinds of notification, built separately

### A. Reminders the user sets (no server, build first)
Examples: "Write today's notes at 20:00", backup reminder, "Review your exam notebook on Friday".
- **Android app:** Capacitor Local Notifications plugin, scheduled on the device (works offline, survives reboot with the plugin's boot receiver; Android 13+ needs the POST_NOTIFICATIONS permission, Android 12+ exact alarms are optional, inexact is fine).
- **Desktop apps:** Electron `Notification` plus a small scheduler in the main process. Only fires while the app (or a tray icon) is running, so add an opt-in "keep running in the tray" setting. Windows needs the app user model ID set for toasts to show.
- **Website / installed PWA:** a notification can only be scheduled for a time the app is open, because the Notification Triggers API was abandoned. Be upfront: reminders on the web fire only while Solarscribe is open or its service worker is alive; for dependable reminders, point to the Android or desktop app.
- **iOS:** web notifications work only for an installed Home Screen web app (iOS 16.4+), and only through push. Reminders there are out of scope until push exists.

### B. Announcements from us ("New year, new notes", a new version, a big feature)
No push server and no subscriber list. Use a **pull model**:
1. We publish one small static file, `announcements.json`, next to the site (for example `{ "id": "2027-new-year", "from": "2027-01-01T09:00", "until": "2027-01-03", "title": "...", "body": "...", "url": "..." }`). Signed by being served from our own origin; the app ignores anything that fails to parse, is older than its `until`, or has an `id` it has already shown.
2. The apps check it **when they start and at most once a day**, and show at most one notification per `id`:
   - **Android:** on app start, fetch the file and *pre-schedule* a local notification for the `from` time. So a January 1 greeting arrives on January 1 even if the phone is offline that day, provided the app was opened any time after we published it. (Needs the file published a week or two ahead, and the user to open the app in that window.)
   - **Desktop:** the main process fetches on start and shows a toast if the window is active or the tray is enabled.
   - **PWA:** on Chromium, Periodic Background Sync (installed apps only, browser decides the timing) lets the service worker check the file; elsewhere it shows an in-app banner on the next visit instead of an operating-system notification.
3. Tapping a notification opens the app (or the `url`), nothing else.
4. **Kill switch:** the file can say `"enabled": false` to stop everything remotely.

**Why not classic Web Push?** It needs a server holding each user's subscription endpoint, which is a user database, a privacy page rewrite and a service to run. Choose it only if we ever need to reach people who have not opened the app for weeks. If we do: VAPID keys, a Vercel function and a small store, opt-in with a separate consent, and a one-click "forget me".

## Phases
1. **Settings switch and storage** (permission handling, quiet hours, frequency cap, "send a test notification").
2. **Android reminders** (Capacitor Local Notifications), then **desktop reminders**.
3. **Announcement file and pull logic** with unit tests (parsing, dedupe by `id`, date windows, kill switch) and the Android pre-scheduling.
4. **PWA background check** where supported, in-app banner elsewhere.
5. **Privacy page, help page, release notes**, and a real-device test matrix: Android 12/13/14, Windows 11, macOS, Chrome and Edge installed PWA, iOS 16.4+ Home Screen app.

## Needs a decision from the owner
- Is a monthly announcement acceptable, or reminders only?
- Tray icon and "run in background" on desktop: yes or no?
- Do we ever want true push (and the server that comes with it)?
- Wording and languages (English and Arabic) for announcements.

## Risks
- Android battery optimisation can delay inexact alarms. Notification permission is denied by many people; the app must stay fully useful.
- Unsigned Windows builds show SmartScreen warnings, which hurts trust in anything that pings the user; code signing comes first.
- Over-notifying kills the "calm" feel of the product; the frequency cap is a hard limit, not a setting.
