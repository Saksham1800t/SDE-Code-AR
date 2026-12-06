# SDE View

A client's website floating in front of a phone's rear camera, controlled with a bare
hand. A web app for **Android + Google Chrome**, with a small server on Cloudflare for
client links and the admin panel that manages them.

QR code or link → start screen → camera → website → point, pinch and scroll →
anchored to a real surface with WebXR where supported.

## Quick start

Needs Node.js 20.19+ or 22.12+.

```powershell
npm install
```

```powershell
npm run dev
```

On a computer, open `http://localhost:5173/e/demo?bypassDeviceCheck=1&debug=1`.

`npm install` copies the MediaPipe runtime into `public/models/wasm`. The hand model
`public/models/hand_landmarker.task` (7.8 MB) is from
[Google's model storage](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task).
The npm cache stays in the project (`.npmrc`).

| Command             | Purpose                                            |
| ------------------- | -------------------------------------------------- |
| `npm run dev`       | Development server on localhost                    |
| `npm run dev:phone` | HTTPS development server on the local network      |
| `npm run build`     | Type-check and build into `dist/`, with the front page's text |
| `npm run preview`   | Serve the build on port `8080`                     |
| `npm run tunnel`    | Build and share over a public HTTPS link           |
| `npm run lint`      | Lint                                               |
| `npm test`          | Run the logic checks                               |

## Tests

`npm test` runs every `tests/*-check.mjs`. They cover gestures, the pointer, window
moving and resizing, AR placement math, the hand model's pose, addresses, the
messages sent to other websites, client links with their database table and server,
the admin server with its sign-in, clients' page designs, and the front page with what
search engines are told.

To try the app in a desktop browser with a simulated hand and AR session, run
`npm run dev` and open
`http://localhost:5173/tests/ar-test.html?bypassDeviceCheck=1&scripted=1` (add
`&noar=1` for the screen view). Set the hand from the console through `window.script`.
`node tests/other-site.mjs` serves a second website for trying outside sites. The
simulation cannot show faults in Chrome's own AR, so check those on a phone.

`npm run dev` has no server, so this page stands in for it:

- Client screens: add `path=/e/acme&api=active` (`api` can also be `paused`,
  `missing` or `failed`).
- Admin panel: `?path=/admin&admin=ok` (`admin` can also be `empty`, `signed-out` or
  `not-set-up`). Changes are forgotten on reload. The stand-in's password is in
  [`tests/ar-harness.js`](tests/ar-harness.js).

## Addresses

| Address       | Shows                                                        |
| ------------- | ------------------------------------------------------------ |
| `/`           | The front page: what SDE View is, an example and contact     |
| `/e/<code>`   | A client's website; see [Client links](#client-links)        |
| `/e/demo`     | A demo shop that is part of the app, for trying the gestures |
| `/demo-site`  | The demo shop as an ordinary page                            |
| `/admin`      | The [admin panel](#admin-panel), after signing in            |
| anything else | "Experience not found"                                       |

| Query flag             | Effect                                                   |
| ---------------------- | -------------------------------------------------------- |
| `?debug=1`             | Shows the debug panel and draws the hand skeleton        |
| `?bypassDeviceCheck=1` | Skips the Android + Chrome check                         |
| `?qr=1`                | Being tried: see [Holding a QR code](#holding-a-qr-code) |

Our own experiences are listed in
[`src/config/experiences.ts`](src/config/experiences.ts).

**Other devices.** A computer gets a QR code that continues on a phone. An iPhone or
another unsupported browser gets a button to visit the website.

**Shared links.** For `/e/<code>` the server puts the client's name, line and picture into
the page, which is what chat apps show; they do not run the app's scripts.

## Holding a QR code

iPhone Safari has no WebXR, so a website cannot be placed on a surface there. Being
tried, behind a flag: in the camera view the website stands above the client's own QR
code (printed, or on a computer screen), follows it and grows as the phone comes nearer.
It faces the viewer rather than tilting like an object in the room, and stays where it
was while the code is out of view. Open on the phone:

```text
https://your-ar-app.example/e/<code>?bypassDeviceCheck=1&qr=1
```

Codes are read in the browser by [zxing-wasm](https://github.com/Sec-ant/zxing-wasm),
(MIT; its engine, [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp), is Apache-2.0),
whose reader file the app serves itself; camera pictures stay on the phone.

## Client links

`/e/<code>` opens a client's website under the client's name, with a **Powered by
SDE View** badge and our contact card. The app asks the server
([`worker/index.ts`](worker/index.ts), at `/api/e/<code>`), which reads a Cloudflare
D1 database. Clients are not stored in this repository.

The front page's **Try it** opens one client's link, `/e/sde-code` (`EXAMPLE_CODE` in
[`src/config/constants.ts`](src/config/constants.ts)). Add that client in the admin
panel and keep it active.

A code is 2 to 40 lowercase letters, numbers and inner hyphens; `admin`, `api`,
`demo`, `e` and `sde` are reserved.

The client's website must allow being shown in a frame, and needs the
[hand control script](#hand-controls-on-your-own-website) for gestures.

## Admin panel

`/admin` lists the clients. For each one it shows the link and its QR code (to
download as PNG or SVG) and lets you:

- **Add or edit** the name, website and view (desktop or mobile). The code cannot be
  changed afterwards, because printed QR codes carry it.
- **Test website:** whether the site allows being shown in the app, and whether the
  hand control script answers. A failed test does not prevent saving.
- **Pause or resume** the link. Clients are never deleted, so a printed code is never
  given to someone else.
- **Design page:** change how the client's pages look; see [below](#page-design).

**Website script setup**, under **Add client**, shows the steps for adding the
[hand controls](#hand-controls-on-your-own-website) to a website, with the lines to copy.

### Page design

The editor shows the client's phone and computer screens, their paused and iPhone pages
and shared link, drawn by the same components visitors get, and a drawing of the AR view.
Clicking part of a preview opens its setting. Nothing changes for visitors until
**Save**.

| Setting    | Choices                                                                 |
| ---------- | ----------------------------------------------------------------------- |
| Logo       | PNG, JPEG or WebP; resized to 512 pixels, at most 200 kB                |
| Words      | Display name, and the line under it (or none)                           |
| Colour     | Buttons and highlights; text on and beside them is adjusted to stay readable |
| Theme      | Dark or light                                                           |
| Background | Glow, solid, or a picture (resized to 1440 pixels, at most 450 kB)      |
| Font       | Modern, classic or technical, from the fonts on the visitor's device    |
| Layout     | Centred, logo on the left, or a banner (phones only)                    |
| Welcome    | A short message under the name                                          |
| Buttons    | The words on **Open in AR**; up to 6 more to call, message or open a page |
| Gestures   | Show or hide the three pictures, and change their captions              |
| Contact    | Reword or hide the card, or make it reach the client instead of us      |
| Badge      | Show or hide "Powered by SDE View"                                      |
| Computer   | Its heading and instruction; reword or hide **Visit website**           |
| QR code    | Black, the brand colour or another; optionally the logo in the middle   |
| Link       | Show or hide the address under the code                                 |
| AR badge   | Ours, or the client's logo and name; theirs also colours the AR buttons |
| AR window  | Starts small, medium or large; visitors can still resize it             |
| Hand       | A glass hand, the visitor's own showing through, or only the pointer    |
| Pointer    | The usual colour, the brand colour or another                           |
| Paused     | The heading and message of a paused link                                |
| iPhone     | The heading and message for phones without AR                           |
| Sharing    | The title and line shown when the link is sent in a chat                |
| Hand signs | [Extra signs](#extra-hand-signs) to turn on, and their effect colours   |

The welcome message, buttons and gestures are on the phone pages. The computer screen has
its own words, and its contact button follows the contact card. Extra buttons take a phone
number, an email address or an `https` address, and nothing else can be linked to.

The panel's QR code and its PNG and SVG downloads look like the one on the computer screen
once the design is saved. A pale colour is darkened until it stands out from white, and a
code with a logo carries more error correction, so it has finer squares. Scan a changed
code with a phone before printing it. A printed code keeps working if the design changes
later, because only its look changes.

Turning the badge off removes "Powered by SDE View" from the client's pages, the AR view
and the shared link. A paused link shows the client's logo, colours, message and contact
card, and is sent nothing else, so the website stays private.

The picture for a shared link is drawn from the name, logo, colour and font when the
design is saved, so a client designed before this existed gets one at the next save; until
then the app's own picture is used. Renaming a client without a display name removes it
until the next save. Chat apps keep previews for a while.

The browser tab takes the name and logo. The design is stored in the database
(`clients.design` and `client_images`, added by
[`0003_design.sql`](migrations/0003_design.sql), and `share_images`, added by
[`0004_share.sql`](migrations/0004_share.sql)); a client without one has the usual look.
Only these settings can be stored: no markup, styles or scripts. Pictures are redrawn in
the browser before upload and checked by their contents on the server, and anyone who
knows a client's link can fetch them and read the design, including any numbers and
addresses in it.

### Admin login

There is one password and no other account. Until it is set, nobody can sign in.

1. In the Cloudflare dashboard, open the Worker, then **Settings → Runtime variables
   and secrets → Add variable**.
2. Enter `ADMIN_PASSWORD` as the key and the password as the value, tick **Secret**
   and deploy. It needs at least 12 characters; use a long random one from a password
   manager, and never put it in a file of this project.
3. Open `/admin` and sign in.

- A sign-in lasts 7 days, or until **Sign out**. Changing the secret ends every
  sign-in, so change it if a device is lost.
- Five wrong tries from one address, or 100 in all, stop further tries for up to 15
  minutes, even with the right password.
- The browser holds a random value that scripts cannot read; the database holds only
  its fingerprint.
- Forgotten password: set the secret again.

## Contact and brand

The **Contact us** buttons open an email to `CONTACT_EMAIL` in
[`src/config/constants.ts`](src/config/constants.ts), which every visitor can read.
`BRAND_NAME` names the app, and with `BRAND_LOGO_URL` makes the badge in the corner of
the camera view. The camera screens take their colours from the top of
[`src/index.css`](src/index.css). The light front page and admin panel have their own,
in [`Home.module.css`](src/pages/Home.module.css) and
[`Admin.module.css`](src/pages/admin/Admin.module.css).

## Front page and search engines

The front page's words, sample websites and steps are in
[`src/home/content.ts`](src/home/content.ts); its pictures are in
[`public/home/`](public/home). The sample businesses and their QR codes are made up.
The 3D window ([`demoScene.ts`](src/home/demoScene.ts)) is loaded after the text, and a
still drawing stands in where the browser cannot draw 3D.

For search engines and shared links:

- The build renders the page into `dist/index.html`
  ([`scripts/prerender.mjs`](scripts/prerender.mjs)), with structured data about the
  service and its questions. Other addresses remove that text before showing.
- The title, description and share picture (`public/share.png`) are set in
  [`index.html`](index.html).
- Only the front page is listed in [`sitemap.xml`](public/sitemap.xml).
  [`_headers`](public/_headers) keeps the admin panel and client links out of search
  results.
- If the app's address changes, update `SITE_ORIGIN` in the constants, `index.html`,
  `robots.txt` and the sitemap. `npm test` checks that they agree.

Adding the site to Google Search Console and submitting the sitemap helps it get
listed; nothing here guarantees a ranking.

## Websites in a frame

An experience with a `siteUrl` shows that website. While developing, adding
`?site=https://…` to an experience's address, such as `/e/demo`, shows another one; a
built app ignores it.

Browser security limits what a web app can do with another website:

- **Some sites refuse to be shown** inside another page (Google, YouTube, Amazon,
  Flipkart and GitHub did when checked on 2026-11-27; Wikipedia allowed it). The panel
  then stays blank or says "refused to connect", and the app cannot detect or bypass this.
- **Hand gestures cannot control the page itself,** unless the site includes the
  [hand control script](#hand-controls-on-your-own-website). Chrome also blocks touch on
  other websites during AR; touch works in the screen view. The
  [window handles](#the-website-window) work by hand on every website.
- Only secure (`https`) addresses are accepted. The site runs sandboxed: it cannot
  navigate the app away, and it is not given the camera.

Framed websites open in **desktop view**: a large window in which the site is laid out
1280 pixels wide (`DESKTOP_PAGE_WIDTH_PX`) and scaled to fit, so text is small until
the window is enlarged or brought closer. Hold the phone sideways, before placing it in
AR. The button above the window switches to **mobile view** and back without reloading.
Sites that pick their layout by device rather than width may still show the mobile one.

### Hand controls on your own website

A website you control can be pointed at, clicked and scrolled by hand, in AR too, and
its visitors can swipe back a page (when that sign is on for the client).

1. Add this to every page, with the address the app runs at:

   ```html
   <script src="https://your-ar-app.example/ar-bridge.js"></script>
   ```

   In Astro, add `is:inline` to the tag. Loaded this way, the script obeys only that
   app, and improvements reach the website without further changes.
2. Publish the website and open it in the app. "Hand controls on" appears under it.

A website can serve its own copy of [`public/ar-bridge.js`](public/ar-bridge.js)
instead, naming the app: `data-app-origin="https://your-ar-app.example"`. For testing
over USB that address is `http://localhost:8080`; **replace it** afterwards, because
any page served at that address on a visitor's device could control the website.

The script only obeys the page that is showing it, and only from a listed address. It
cannot type or open the keyboard, open other websites in new tabs, start downloads, or
reach inside frames within the page. Sign-in may not work inside any frame.

## Test on an Android phone

The camera and AR only work over **HTTPS** or on `localhost`.

### Public link (Cloudflare quick tunnel)

```powershell
npm run tunnel
```

Open the printed link on the computer and scan its code with the phone. No account is
needed. Anyone with the link can open the app until you press Ctrl+C. The
free service has no uptime guarantee; the script retries with growing pauses.

It needs `.tools/cloudflared.exe` (or `cloudflared` on `PATH`):

```powershell
New-Item -ItemType Directory -Force .tools; curl.exe -fL -o .tools\cloudflared.exe https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
```

To run the two steps yourself: `npm run preview`, then
`cloudflared tunnel --url http://localhost:8080`.

### USB cable

Turn on **USB debugging** on the phone, run `npm run build` and `npm run preview`, then
forward the port with either:

- **adb** ([platform tools](https://developer.android.com/tools/releases/platform-tools)):
  `adb reverse tcp:8080 tcp:8080`, repeated after reconnecting; or
- **desktop Chrome**: `chrome://inspect/#devices` → **Port forwarding** → `8080` to
  `localhost:8080`.

Open `http://localhost:8080/` on the phone.

### Same Wi-Fi

Run `npm run dev:phone`, open the printed **Network** address on the
phone, and accept the certificate warning (**Advanced → Proceed**). Allow Node.js
through Windows Firewall if the page does not load.

### Hosting it

The app is set up for **Cloudflare Workers** static assets. In the Cloudflare
dashboard, create a Worker from the GitHub repository with:

| Setting           | Value                            |
| ----------------- | -------------------------------- |
| Project name      | `ar` (as in `wrangler.jsonc`)    |
| Production branch | `saksham`                        |
| Build command     | `npm run build`                  |
| Deploy command    | `npx wrangler deploy`            |

Before the first deployment, create a D1 database named `sde-ar`, run the files in
[`migrations/`](migrations) in its console, and put its ID in
[`wrangler.jsonc`](wrangler.jsonc). When an update adds a file there, run it before
publishing that update.

Every push to that branch then builds and publishes the app.
[`wrangler.jsonc`](wrangler.jsonc) sends unknown paths to the app, and
[`public/_headers`](public/_headers) sets the response headers. Then set up the
[admin login](#admin-login).

Elsewhere, serve `dist/` (from `npm run build`) over HTTPS and send every unknown path
to `index.html`.

## Using it

| Gesture                                         | Action                              |
| ----------------------------------------------- | ----------------------------------- |
| Raise the index finger                          | Move the cursor, highlight buttons  |
| Touch thumb and index tips                      | Click                               |
| Raise index and middle fingers, curl the others | Scroll: move the whole hand up/down |

Scrolling works like touch: move up to see what is further down.

### Extra hand signs

These are off unless turned on for a client in the page editor; they then also appear on
its start screen. Hold a sign for about a second, while a ring fills, and its effect
plays over the AR view. The fist is held a little longer, and the swipe and pinch and pull
act as they are made.

| Sign                                         | What happens              |
| -------------------------------------------- | ------------------------- |
| Thumbs up                                    | Confetti                  |
| Open palm, fingers spread                    | Fireworks                 |
| Thumb, index and little finger out           | Floating hearts           |
| Shaka: thumb and little finger out           | Stars                     |
| Index finger and thumb curved into half a heart | The heart is completed |
| Both thumbs up                               | More confetti             |
| Both palms open                              | Fireworks everywhere      |
| A heart made with both hands                 | A large heart             |
| Palms pressed together                       | Flower petals             |
| Pinch with both hands, move them apart or in | Resizes the window, at once |
| Fist                                         | Glides the window back to where it first appeared, at its first size |
| Flat hand, rested a moment, swiped quickly to the right | Goes back a page of the website |

With a sign for two hands turned on, the app follows a second hand, which asks more of
the phone, and both hands must be free. With pinch and pull on, pinches do not click
while both hands are in view: bring both in before pinching. In the **Real** hand
setting only the pointing hand shows through the website.

The swipe works only on a website that includes the [hand control script](#hand-controls-on-your-own-website):
the app cannot reach into another website's pages, so it asks the script to go back. The
script goes back only within the website's own pages, and does nothing on its first page,
so a swipe can never take the visitor out of the app. A hand that arrives already moving,
moves slowly, or is pinching (as when dragging the window) is not a swipe, and a swipe to
the left does nothing, so that a hand returning from one is not mistaken for another.

Signs are recognised from finger shapes (`src/hand/signs.ts`, thresholds in
[`src/config/constants.ts`](src/config/constants.ts)). The tests use poses of the 3D
hand model, so how reliably each reads real hands has to be judged on phones.

### The website window

| To…                      | Pinch…                    | Then, still pinching                   |
| ------------------------ | ------------------------- | -------------------------------------- |
| Move the window          | the bar below it          | move your hand                         |
| Change its depth         | the bar below it          | push your hand away or pull it closer  |
| Make it larger / smaller | the arc at its corner     | drag away from or toward the middle    |

The bar and the arc can also be dragged by touch (touch moves and resizes; depth needs
the hand). Depth is judged from how large your hand looks to the camera. In AR the
window stays in the room and really moves closer or farther; on the screen view,
closer and farther only make it larger and smaller. **Reset window** restores the
screen view, and **Place again** puts an AR window back on a surface. Hand tracking
updates less often than the screen draws, so a dragged window trails slightly.

**Your hand in front of the website.** A frosted-glass 3D hand is drawn over your real
one and follows its joints. `HAND_DISPLAY` chooses what is shown:

| `HAND_DISPLAY` | Shows                                                                      |
| -------------- | -------------------------------------------------------------------------- |
| `model`        | The 3D glass hand (default)                                                |
| `cutout`       | An opening in the website that reveals the real hand; also the fallback if the model cannot load |
| `off`          | Neither: the website covers your hand                                      |

- **Look:** `VIRTUAL_HAND_*` sets the glass and rim colours, how solid it is
  (`..._CENTER_OPACITY`, `..._EDGE_OPACITY`), the wrist fade and the thickness. Raise
  the centre opacity if the hand is too faint over the white website.
- **Movement:** tracking results are old when they arrive, so the shown hand is
  predicted forward and redrawn up to 30 times a second. It can overshoot briefly;
  lower `OCCLUSION_PREDICTION` if it runs ahead (`0` turns prediction off). The cursor
  is not predicted, and sits apart from your fingertip because of `CURSOR_SENSITIVITY`.
- **Limits:** the real hand is not erased from the camera picture, so parts of it can
  show around the model outside the website. One hand is shown.
- **Models:** `public/models/hands/` holds the MIT-licensed "generic-hand" models from
  `@webxr-input-profiles/assets` ([licence](public/models/hands/LICENSE.md)).

**AR.** Where Chrome supports WebXR with camera access, Start opens AR: move the phone
over a table or floor until a ring appears, then tap or pinch to stand the website
above it. **Place again** places it anew. Otherwise, or after pressing back, the
website floats over the camera view. The debug panel shows `WEBXR` or `FALLBACK`.

## Tuning

All thresholds are in [`src/config/constants.ts`](src/config/constants.ts). Use
`?debug=1` to watch the values while adjusting.

### Pinch

Read `Pinch` with the fingers apart, then touching. The start threshold must be above
the touching value and the release threshold below the relaxed pointing value.

| Constant                       | Effect                                                        |
| ------------------------------ | ------------------------------------------------------------- |
| `PINCH_THRESHOLD_NORM`         | Raise if touching fingers do not click                        |
| `PINCH_RELEASE_THRESHOLD_NORM` | Keep above the start threshold; the gap prevents flicker      |
| `PINCH_DEBOUNCE_MS`            | Shortest time between two clicks                              |
| `PINCH_DEPTH_WEIGHT`           | `0` ignores depth; raise if fingers that only overlap click   |
| `PINCH_AIM_WINDOW_MS`          | How far back to find where the cursor was before pinching     |
| `PINCH_HOLD_AFTER_MS`          | When a pinch is reported as `PINCH_HOLD`                      |

### Cursor

| Constant             | Effect                                                               |
| -------------------- | -------------------------------------------------------------------- |
| `CURSOR_SENSITIVITY` | Higher reaches corners with less movement; `1` sits on the fingertip |
| `CURSOR_DEADZONE_PX` | Higher holds steadier but trails the finger more                     |
| `CURSOR_GLIDE_MS`    | Animation between updates; higher is smoother but lags               |
| `HAND_LOST_GRACE_MS` | How long cursor and gesture survive when the hand drops out          |

### Scrolling

| Constant                | Effect                                                       |
| ----------------------- | ------------------------------------------------------------ |
| `SCROLL_SENSITIVITY`    | Higher scrolls further for the same movement                 |
| `SCROLL_DEADZONE_PX`    | Higher ignores more hand shake                               |
| `SCROLL_SMOOTHING_MS`   | Higher is smoother but trails the hand; `0` jumps            |
| `TWO_FINGER_ENGAGE_MS`  | How long the pose is held before scrolling starts            |
| `TWO_FINGER_RELEASE_MS` | How long the pose may flicker before scrolling ends          |
| `FINGER_EXTENDED_RATIO` | Lower if raised fingers are not detected; higher if too easy |

### AR placement

| Constant                            | Effect                                          |
| ----------------------------------- | ----------------------------------------------- |
| `AR_SURFACE_SCREEN_WIDTH_FRACTION`  | Share of screen width the placed website fills  |
| `AR_SURFACE_SCREEN_HEIGHT_FRACTION` | The same limit for height                       |
| `AR_SURFACE_MIN_WIDTH_M` / `MAX`    | Physical size limits in meters                  |
| `AR_SURFACE_GAP_M`                  | Space between the real surface and the website  |
| `AR_SURFACE_MAX_TILT_DEG`           | How far the website leans back                  |
| `AR_AIM_SLOPE`                      | How far below screen center the ring aims       |

### Website window

| Constant                       | Effect                                                      |
| ------------------------------ | ----------------------------------------------------------- |
| `DESKTOP_PAGE_WIDTH_PX`        | Page width given to a site in desktop view                  |
| `WINDOW_DEPTH_SENSITIVITY`     | Higher moves the window further for the same hand movement  |
| `WINDOW_DEPTH_DEADZONE`        | Raise if moving the window also changes its depth           |
| `WINDOW_DEPTH_SMOOTHING`       | Lower is steadier but slower to follow                      |
| `WINDOW_MIN_SIZE` / `MAX_SIZE` | Resize limits on the screen view                            |
| `AR_DESKTOP_*`                 | Size of a desktop window when placed in AR                  |
| `AR_WINDOW_*`                  | How small, large, near and far an AR window can be made     |

## Performance

Aim: `FPS` of 30 or more in the debug panel. Hand tracking runs in a worker, cursor
and AR movement bypass React, and tracking slows down when no hand is visible.

If the phone is slow or gets hot, try these in order:

| Constant                   | Effect                                                   |
| -------------------------- | -------------------------------------------------------- |
| `HAND_TRACKING_TARGET_FPS` | Tracking rate cap while a hand is visible                |
| `HAND_INPUT_MAX_SIDE`      | Smaller tracking images: faster, less precise            |
| `HAND_IDLE_TRACKING_FPS`   | Rate with no hand (after `HAND_IDLE_AFTER_MS`)           |
| `CAMERA_CONSTRAINTS`       | Camera resolution and frame rate for the screen view     |
| `AR_FRAMEBUFFER_SCALE`     | Resolution of the AR drawing layer                       |

Other tracking settings: `HAND_SMOOTHING_ALPHA` (lower is steadier but lags),
`HAND_MIN_*_CONFIDENCE`, and `HAND_TRACKING_DELEGATES` (GPU first, then CPU). Close
the debug panel when judging smoothness: it also costs a little.

## How it fits together

| Folder             | Responsibility                                               |
| ------------------ | ------------------------------------------------------------ |
| `src/components`   | Camera video, cursor, debug panel and screens                |
| `src/hand`         | MediaPipe (worker), smoothing, gesture recognition           |
| `src/interaction`  | Cursor, pinch-to-click, two-finger scroll, window dragging   |
| `src/ar`           | Coordinate mapping, WebXR anchoring, screen overlay fallback |
| `src/website`      | The website window, framed websites and the demo shop        |
| `src/pages`        | Routes and the experience that wires everything together     |
| `src/home`         | The front page's content, 3D window and search data          |
| `src/pages/admin`  | The admin panel                                              |
| `src/shared`       | Rules for client details, used by the app and the server     |
| `worker`           | The server: client links, admin changes and signing in       |

Hand tracking never touches the website: it publishes landmarks, which become pointer
states, which the click and scroll controllers apply through ordinary DOM events. Those
events cannot reach inside another origin's frame, so for other websites the pointer is
sent as messages, which only a website with the script acts on.

## Privacy

Camera images are processed on the phone and not uploaded. MediaPipe tries to send
usage metrics to Google; the app blocks this in
[`handWorker.ts`](src/hand/handWorker.ts) and with the `connect-src 'self'` policy in
[`index.html`](index.html). A "blocked" console message about once a minute is expected.

To limit guessing, the server stores the network address of recent admin sign-in
tries; entries older than 15 minutes are removed at the next try.

## Troubleshooting

| Problem                        | Try                                                                       |
| ------------------------------ | ------------------------------------------------------------------------- |
| "A secure connection…"         | Use `https://`, or `localhost` with port forwarding                       |
| Camera blocked                 | Chrome address bar → Permissions → Camera → Allow, then reload            |
| No AR, only the screen view    | Update Chrome and **Google Play Services for AR**                         |
| No ring appears in AR          | Use a well-lit, textured surface and move the phone slowly                |
| Tracking drops out             | Add light and keep the whole hand in view                                 |
| Pinch or scroll not recognised | Check `Gesture` and `Pinch` in the debug panel, then tune                 |
