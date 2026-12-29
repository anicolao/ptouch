# Test: Inspect the raster

Compare the encoded patches and verify every downloaded dot.

## Inspect the three stroke widths

![Inspect the three stroke widths](./screenshots/000-patterns.png)

**Verifications:**
- [x] The three enlarged crops are present
- [x] The first patch has a nominal 0.071 mm line width

---

## Restore the pixel view on reload

![Restore the pixel view on reload](./screenshots/001-dots.png)

**Verifications:**
- [x] The image uses exactly one device pixel per dot
- [x] The PNG matches all 199,680 source dots

---

## Inspect square dots at 180 dpi

![Inspect square dots at 180 dpi](./screenshots/002-square.png)

**Verifications:**
- [x] One dot matches two high-resolution dots
- [x] 48 by 25 samples at four times magnification

---

