# P-touch lab

## Label maker

Open the static app in desktop Chrome with a Brother PT-D610BT and 24 mm laminated tape. Edit the sample or choose **New label**. The **Calibration** link opens the ruler and blackletter experiments.

- Type up to four lines. Choose regular, bold, monospaced or Gothic lettering, automatic or fixed point size, alignment, a box or bubble, and inverse printing. The size menu lists only sizes that fit the current lettering, frame and QR layout. If edits make your chosen size too large, the editor reduces it and restores your choice when it fits again. One style applies to the text block. Fonts use the bundled Latin subsets.
- Add a QR code on either side or clear the text for a standalone code. The 62 UTF-8 byte limit keeps at least three head dots per module and a four-module quiet zone. The QR stays black on white when the text is inverted.
- Check the preview, use **Detail** to inspect the dots, or download the raw PNG. The editor grows the raster with the content from approximately 30 to 180 mm. The dimension excludes additional printer feed. The preview shows 24 mm tape around the printable area. The PNG contains only the 128 printable rows.
- Choose **Bluetooth** (paired printer) or **USB** (data cable), then **Connect** and **Print label** for one copy. The app checks the cartridge again before sending, then disconnects. Check the tape before retrying any interrupted transfer.

New designs default to 360 dpi along the tape and 180 dpi across it, based on the physical blackletter comparison. The raw PNG has twice as many columns per millimetre as rows in this mode. The preview corrects the aspect ratio. Text outlines are sampled at 1440 dpi and thresholded at half coverage. QR modules use exact whole dots. The PNG and screen preview both come from decoding the job sent to the printer.

### WebUSB

On HTTPS or localhost, choose **USB** in the editor or calibration page. Click **Connect** and choose the PT-D610BT in [Chrome’s WebUSB picker](https://developer.chrome.com/docs/capabilities/usb). Connecting only requests status. A single previously authorized matching device can reconnect on the next click. Disconnect before switching transports. If the interface is busy, close other printer tabs and apps.

The D610BT uses the same final raster over USB and Bluetooth. USB uses the printer interface’s bulk endpoints and checks every transfer length. Both paths require the D610BT status signature and 24 mm laminated media on connect and immediately before printing. The [WebUSB scenario](tests/e2e/009-usb/README.md) simulates selection, unplugging, a single print and reload.

**Calibration → Check QL-700** is a separate read-only status test. Turn off Editor Lite on the QL-700. This uses the same USB transport with a different [USB product ID](https://www.manualslib.com/manual/4381951/Brother-Ql-700.html?page=90) and [status signature](https://brother.manymanuals.com/printers/ql-700/user-manual-22724/13). The QL-700 needs a separate roll layout and raster encoder before printing can be enabled.

### Typeface gallery

Choose **Browse fonts** to compare the first 24 characters of your first nonblank line across all 16 typefaces. Each sample uses the outlines that generate the label. The gallery checks the whole label for unsupported characters. The main preview shows the actual printed dot pattern, frame and spacing.

The original Regular and Bold (Inter), Mono (IBM Plex Mono) and Gothic (UnifrakturMaguntia) choices are joined by Nunito, Oswald, Barlow Condensed, Bebas Neue, Space Mono, Merriweather, Lora Italic, Roboto Slab, Stardos Stencil, Caveat, Pacifico and Bungee. Fontsource supplies local Latin subsets. The static build includes their license notices in `font-licenses.txt`. See the [gallery scenario](tests/e2e/008-fonts/README.md).

### Local history

The editor replays design changes, undo and redo from an append-only IndexedDB log. A reload restores the draft and starts disconnected. **New label** starts a fresh design and retains earlier events, including previous text and QR contents. The undo window is 100 edits. Each deployment path has separate storage. Use a single editor tab per path. Clearing site data removes local history.

See the [simulated print](tests/e2e/005-editor/README.md) and [mobile editor](tests/e2e/006-mobile/README.md) scenarios.

## Gothic text comparison

Choose **Gothic text** and print **Quill & Ink** once at each horizontal DPI on the same 24 mm laminated tape. Reconnect between prints. Each label identifies its resolution. Check the large Q and ampersand for smooth curves, then check whether the tiny joins, pointed ends and white spaces survive at 16 pt. The **Compare** view shows the same 16 pt crop decoded from each job. Use the tape at normal reading distance to judge the default.

Both samples use UnifrakturMaguntia at 40 and 16 pt. At build time the app renders the same outlines on a 1440 dpi grid and marks a dot black when at least half its area is covered. The printer gets only black or white dots. The 360 dpi setting can refine horizontal edges while vertical resolution stays at 180 dpi. The small resolution identifier is the only change to the artwork.

## 10 cm ruler

Open the Pages preview in desktop Chrome with a paired PT-D610BT and 24 mm laminated tape. Click **Connect printer** and **Print ruler** once. Keep the page open while the printer receives data. Measure the centres of the 0 and 10 ticks with an independent ruler. Save the observed length to compare it with 100 mm. The preview scales with the screen.

Choose **Horizontal DPI** before printing. The second number is always 180 dpi across the tape. Each half-millimetre tick is rounded independently. The 1-, 2- and 3-dot patches use equal strokes and gaps. Compare the first patch at 180 dpi with the second at 360 dpi for the same nominal line and gap width. Measurements are stored separately per setting.

| Horizontal × vertical | Raster | 0–10 cm span | One-dot tick width |
| --- | --- | --- | --- |
| 360 × 180 (default) | 1560 × 128 | 1417 dots (99.977 mm) | 0.071 mm |
| 180 × 180 | 780 × 128 | 709 dots (100.048 mm) | 0.141 mm |

The 180 dpi ruler looked better overall, with visibly uneven half-millimetre spacing and even-looking millimetre ticks. The first physical 360 dpi ruler appeared to scale. One-dot lines had visible but uneven gaps, two-dot lines looked nearly even, and three-dot lines looked even. No precise measurement was recorded. The 25 rows of each digital patch have uniform strokes and gaps. Use **Patches** for enlarged crops or **1:1 dots** for one display pixel per raster dot. **Save PNG** exports a lossless image at the selected resolution decoded from the print payload. At 360 dpi printed dots are twice as tall as they are wide, so the raw square-pixel image looks stretched horizontally. **Fit** shows the tape proportions but can introduce aliasing.

High-resolution mode is experimental. The media and advanced mode bytes follow the [related E560BT implementation](https://github.com/vowstar/ptouch-rs/blob/main/crates/ptouch-core/src/protocol.rs). Standard mode uses the framing of the successful ABC test label. In high-resolution mode a physical span near 200 mm would indicate that the printer ignored the request. An idle reply alone cannot confirm delivery or scale.

### Development

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. The Svelte SPA builds to static files in `dist/` with `npm run build`. It talks directly to Web Serial without a native service. The browser stores an append-only IndexedDB log per deployment path. Reload replays the projection, then records a new offline session. Only live actions can write to the printer. Measurements and history stay on this device.

Run `npm test`, `npm run build`, `npx playwright install chromium --only-shell`, and `npm run test:e2e`. The [scenario](tests/e2e/001-ruler/README.md) uses a simulated serial port, strict screenshot comparisons, and generated verification docs. Review intentional updates with `npm run test:e2e:update-snapshots` on macOS. Same-repository PRs stage under `pr<number>/` on gh-pages. Publish Pages runs from main and publishes the staged site. Merging deploys the app at the root.

## Earlier hardware experiments

# PT-D610BT on nix-darwin

Connect one powered PT-D610BT by USB. From this directory, run the status check first.

```sh
nix run .
```

The default command consumes no tape. To send **one** copy of [the test label](test-label.png) with normal final feed and cut, load 24 mm tape and run the following once.

```sh
nix run . -- print
```

![Test label with ABC 123 and a right arrow](test-label.png)

The fixture is a 415 × 128 pixel, 1-bit indexed PNG. At 180 dpi the image spans about 59 mm along the tape. Physical feed margins can add length. Check that the arrow points right and the text is centered across the tape. A successful command reports submission. Check the output before retrying.

## Baseline on Apple Silicon

USB discovery and status reads worked as a regular user. The printer reported 24 mm laminated tape, white with black lettering, 128 printable dots, and error code `0x0000` before and after submission. One label printed upright without clipping and cut automatically.

The flake pins the local nix-darwin system's nixpkgs revision. It builds `ptouch-print` 1.7-unstable-2026-01-23 with GNU argp, restricts USB selection to the PT-D610BT, and makes raster submission failures return a nonzero exit code. No system configuration changes are needed.

Use `nix run .#driver -- --help` for the underlying CLI. The driver accepts arbitrary print commands, bypassing the fixture checks. See [MVP_PLAN.md](MVP_PLAN.md) for the web app plan.

## Bluetooth

The same test label printed upright and cut correctly on the PT-D610BT over Bluetooth Classic. These commands have no USB fallback.

```sh
nix run .#pair                 # Discover and initiate pairing once
nix run .#bluetooth            # Read status without printing
nix run .#bluetooth -- print   # Send one test label on 24 mm laminated tape
```

Enable Bluetooth on the printer. Compare the codes and confirm promptly on the printer and in the terminal when prompted. Allow any macOS Bluetooth prompts. If pairing times out, check the pairing state again before repeating. On this Mac the pairing CLI reported an error, then opening the Bluetooth serial port triggered macOS pairing and the device appeared in the paired list. Once paired, the status and print commands worked without further confirmation.

The flake runs [the PNG encoder](bluetooth.py) at build time. The [macOS helper](bluetooth.m) looks up the paired printer's Serial Port Profile and uses IOBluetooth RFCOMM directly. The ordinary serial device timed out on this Mac. A successful send does not guarantee physical completion. We saw no automatic completion report within 30 seconds even though the label printed. The helper now listens for six seconds after sending and reports unconfirmed delivery if the printer stays silent. Never retry without checking the printer.

## Static browser test

Run `nix run .#static` and open [the standalone page](http://127.0.0.1:8611/) in desktop Chrome. The server serves files only. Pair the printer with the computer once, click **Connect**, and choose the D610BT if prompted. Expect **Ready** with the loaded tape width. The test label requires 24 mm laminated tape.

For a static HTTPS host such as GitHub Pages, build with `nix build .#site` and serve the contents of `result/` together. Paths are relative. Each origin needs its own printer grant.

When a paired device is disconnected and exactly one Bluetooth serial port is authorized, a temporary same-origin iframe starts opening it. Chrome can signal a Bluetooth connection before that open completes. The main page then opens its own handle. The first successful handle reads printer status. The page closes any late success and never duplicates print writes. With multiple authorized SPP ports, the page avoids guessing which one is the printer and uses a single open.

[Run the diagnostic](http://127.0.0.1:8611/probe.html) to see the timing on an idle printer. The diagnostic uses status queries only. A same-object InvalidStateError and a ten-second timeout on the first open are expected on affected Macs. Look for a valid D610BT reply on the second handle. This is an experimental workaround for a browser-specific issue.

## Helper-assisted fallback

Run `nix run .#web` and open [the test page](http://127.0.0.1:8610/) in desktop Chrome. The page sends the same raster bytes as the native Bluetooth test directly through [Web Serial](https://developer.chrome.com/blog/serial-over-bluetooth).

1. Pair the printer once. Keep other printer apps disconnected. Click **Connect**.
2. Choose the PT-D610BT in Chrome. The page reuses the permission on reload if there is only one granted Bluetooth serial port.
3. With 24 mm laminated tape loaded, click **Print test label** once. Keep the tab open until the status check finishes. Verify the cut label before any further attempt.

On macOS 26, a [Chromium Bluetooth discovery issue](https://issuetracker.google.com/issues/569041183) can cause a ten-second timeout. The local page calls `POST /prepare` before opening Web Serial. The helper reads status, releases the channel, and waits 350 ms for macOS to finish closing it. If opening the native channel fails, the helper can disconnect the paired D610BT and retry up to twice. This can interrupt another app using that printer. The endpoint accepts only same-origin requests with the custom header and has no print operation. Chrome reads status again and handles all print bytes.

Use [direct mode](http://127.0.0.1:8610/?direct) to skip the helper for comparison. Build just the static files with `nix build .#site`. Keep the preview and binary together when hosting them.

Run `node tests/web.mjs` for simulated port checks. These tests exercise fragmented replies, a tape change between connection and printing, and the bytes sent for one label. They do not verify hardware delivery.
