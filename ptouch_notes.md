**Yes. The Brother P-touch and QL-700 protocols are very closely related.** For many P-touch models, the protocol is not merely reverse-engineered — Brother has officially published byte-level documentation intended for developers implementing their own printer drivers.

Both families use Brother's **raster command language**, in which the host renders a label as a monochrome bitmap and sends it to the printer one raster line at a time.

## **Protocol comparison**

Using the PT-P700 as a representative P-touch printer:

| Feature                         | QL-700         | PT-P700          |
| ------------------------------- | -------------- | ---------------- |
| Physical interface              | USB            | USB              |
| Printing technology             | Direct thermal | Thermal transfer |
| Media                           | DK rolls       | TZe cartridges   |
| Native resolution               | 300 dpi        | 180 dpi          |
| Print head                      | 720 dots       | 128 dots         |
| Uncompressed raster line        | 90 bytes       | 16 bytes         |
| Status response                 | 32 bytes       | 32 bytes         |
| Automatic cutting               | Yes            | Yes              |
| Official protocol documentation | Yes            | Yes              |

The command sets share many of the same opcodes.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://download.brother.com\&sz=32)

download.brother.com+3



| Command   | Hexadecimal | Purpose                   |
| --------- | ----------- | ------------------------- |
| `ESC @`   | `1B 40`     | Initialize                |
| `ESC i S` | `1B 69 53`  | Request status            |
| `ESC i a` | `1B 69 61`  | Select command mode       |
| `ESC i z` | `1B 69 7A`  | Declare print information |
| `ESC i M` | `1B 69 4D`  | Set printing options      |
| `ESC i K` | `1B 69 4B`  | Set advanced options      |
| `ESC i d` | `1B 69 64`  | Set feed margin           |
| `g`       | `67`        | Transfer raster data      |
| `FF`      | `0C`        | Print intermediate page   |
| `Ctrl-Z`  | `1A`        | Print final page          |

There are subtle differences even where the opcodes are identical. For example, an uncompressed raster line is framed differently:

```
QL-700:  67 00 5A [90 bytes of pixels]
PT-P700: 67 10 00 [16 bytes of pixels]
```

So the protocols are closely related, but not wire-compatible.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://download.brother.com\&sz=32)

download.brother.com+1



## **Official documentation**

- [QL-700 Raster Command Reference](https://support.brother.com/g/b/sp/manualtop.aspx?c=ca\&lang=en\&prod=lpql700eus\&utm_source=chatgpt.com) — version 6.0, published in 2011.
- [PT-H500, PT-P700 and PT-E500 Raster Command Reference (PDF)](https://download.brother.com/welcome/docp000771/cv_pth500p700e500_eng_raster_111.pdf?utm_source=chatgpt.com)
- [PT-E550W, PT-P750W and PT-P710BT Raster Command Reference (PDF)](https://download.brother.com/welcome/docp100064/cv_pte550wp750wp710bt_eng_raster_102.pdf?utm_source=chatgpt.com)

## **Existing open-source implementations**

| Project                                                                                              | Language | Coverage                                                  |
| ---------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------- |
| [brother_ql](https://github.com/pklaus/brother_ql?utm_source=chatgpt.com)                            | Python   | QL-700 and most QL printers                               |
| [brother_pt](https://github.com/treideme/brother_pt?utm_source=chatgpt.com)                          | Python   | Several P-touch models; inspired directly by `brother_ql` |
| [ptouch-print](https://git.familie-radermacher.ch/linux/ptouch-print.git/?utm_source=chatgpt.com)    | C        | Wide range of USB P-touch printers                        |
| [ptouch-print-macOS](https://github.com/DavidPhillipOster/ptouch-print-macOS?utm_source=chatgpt.com) | C        | macOS port using libusb                                   |

`ptouch-print` is particularly interesting because it supports a number of desktop labelers with built-in keyboards, including the PT-D410, PT-D450, PT-D460BT, PT-D600 and PT-D610BT. Even the Bluetooth-only P-touch Cube PT-P300BT has been reverse-engineered.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+2



## **Could you build a unified driver?**

Absolutely. If you already have code that drives the QL-700, I would extend it rather than start over.

A sensible architecture would share:

- Label layout, text, graphics and barcode rendering.
- Monochrome bitmap generation.
- USB transport and device discovery.
- Common command encoding.
- Status handling.

Then use model-specific implementations for print-head geometry, raster framing, media identification, cutter behaviour, margins and initialization.

You could readily implement this in TypeScript using `node-usb`, without requiring Brother's software or the operating system's printing infrastructure.

**Which P-touch model do you have?** The exact model number would let me establish precisely how much of the QL-700 implementation could be reused.