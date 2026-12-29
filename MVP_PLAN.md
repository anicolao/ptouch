# MVP plan for a local label printer

**First release** — Open a local web page on this Mac, type “USB-C cables”, preview it on the loaded tape, and click **Print** once to get one cut label from the Brother PT-D610BT.

Start with USB and the TZe cartridge already in the printer. Assume the second printer is the QL-700 discussed in [the project notes](ptouch_notes.md). Confirm that model before starting the second adapter.

## 1. Prove the print path first

**Verified on Apple Silicon with nix-darwin.** See the [USB test instructions](README.md) for commands and the [test bitmap](test-label.png).

- [x] Build a pinned `ptouch-print` with the macOS dependency fix in the project flake.
- [x] Identify the PT-D610BT and read 24 mm laminated tape with 128 printable dots as an ordinary user.
- [x] Print one upright, unclipped “ABC 123 →” PNG and confirm automatic cutting.
- [ ] Measure physical feed margins before promising an exact cut length in the UI. Keep other widths disabled until tested.

Use this driver for the first web adapter. The PT-P700 byte sequences in the notes are examples for another model.

### Bluetooth and the PWA

The same fixture printed and cut over Bluetooth Classic SPP using native macOS RFCOMM. See [Bluetooth setup](README.md#bluetooth). The printer answered status queries but sent no completion packet during the 30-second test window. Show **Sent** after a successful transfer and never resend automatically.

The [helper-assisted test](README.md#helper-assisted-fallback) printed a physical label with paced Web Serial writes in desktop Chrome. The [standalone test](README.md#static-browser-test) now reads status from a disconnected printer using browser APIs alone. It opens a second handle after the Bluetooth connect event to work around [Chromium issue 569041183](https://issuetracker.google.com/issues/569041183).

The user confirmed a physical test label printed from the static site on port 8611 without the native helper. The verified fixture is 415 × 128 dots on 24 mm laminated tape. Test the intended HTTPS origin, additional lengths, and narrower tape separately. Keep the native helper available as a fallback.

## 2. Build one editor screen

Use a small TypeScript browser client and a Node.js service on the same Mac. Serve the UI and API from one loopback origin. No database or build-time dependency on a connected printer.

1. Show printer name, connection state, loaded tape width, and **Refresh**.
2. Accept one or two lines of plain text. Use one bundled font, center the lines, fit the type to the printable height, and grow label length with the text. Reject blank input, unsupported glyphs, and oversize layouts with a specific explanation.
3. Show the monochrome preview at the correct aspect ratio, with tape edges and nonprintable areas drawn outside the image. Show estimated length in millimeters and identify any unmeasured feed allowance.
4. Enable **Print** only for a current preview and a ready printer. Disable it while sending. Keep the text after success or failure so the user can edit or deliberately print again.

Defer remote access, saved templates, images, barcodes, multiple copies, and a printer picker.

## 3. Connect preview to print

Keep text layout independent of the printer. A small adapter exposes `getStatus()` and `print(bitmap, media)`. Status includes model, readiness, and a media profile with resolution, printable bounds, and length limits. The D610BT adapter owns CLI invocation, device selection, media interpretation, and cut behavior.

| Request | Behavior |
| --- | --- |
| `GET /api/printer` | Read status and media. Explain missing software, disconnected USB, or missing tape. |
| `POST /api/preview` | Validate text and render a 1-bit PNG on the server. Return the preview, measurements, and a short-lived ID tied to the bitmap and media profile. |
| `POST /api/print` | Accept the preview ID, lock the printer, recheck the model and media, then send the stored PNG once. Reject stale or reused IDs and concurrent jobs. |

Invalidate the preview on edits and ignore late preview responses. If the cartridge width changes, request a new preview. Run the CLI with fixed arguments and a private temporary file, clean up after each job, and enforce a timeout. Validate the request origin and accept only JSON for writes.

Report **Sent** when the backend accepts a job. Reserve **Printed** for confirmed completion. If communication fails after sending begins, show **Check the printer before trying again** and never retry automatically.

## 4. Verify the release

- [ ] With a fake adapter, run layout and API tests without USB. Compare preview pixels with the bitmap handed to the adapter. Exercise blank input, long text, two lines, disconnected hardware, changed media, double clicks, and timeouts.
- [ ] On the D610BT, print one short label and one two-line label. Compare both with the preview and record measured lengths and cut behavior. Verify unplugging and reconnecting preserves the draft.
- [ ] Document setup and one local start command. Repeat the edit → preview → print flow from a fresh start.

## Next printer

For the QL-700, add a separate adapter and begin with one known DK roll. Evaluate [brother_ql](https://github.com/pklaus/brother_ql) using the same physical test. Let its media profile specify fixed dimensions for die-cut labels or variable length for continuous rolls. Reuse the editor, renderer, and job handling. Render again at the selected printer's resolution whenever the target changes. Keep raster framing and cutter commands inside each backend.
