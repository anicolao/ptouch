"""Encode the test PNG at build time for the PT-D610BT."""
import struct
import sys
from PIL import Image


def raster(path):
    # Match the PT-D610BT command sequence in the pinned ptouch-print driver.
    with Image.open(path) as image:
        if image.height != 128:
            raise ValueError("Expected a full-height 128-dot image")
        # One column per raster, top dot first, black dots set.
        columns = image.convert("1").transpose(Image.Transpose.TRANSPOSE).tobytes()
        job = bytearray(b"\x1bia\x01\x1biz\x00\x00\x18\x00")
        job.extend(struct.pack("<I", image.width))
        job.extend(b"\x02\x00\x1bid\x01\x00M\x00")
        for start in range(0, len(columns), 16):
            job.extend(b"G\x10\x00")
            job.extend(b ^ 255 for b in columns[start:start + 16])
        return job + b"\x1a"


sys.stdout.buffer.write(bytes(100) + b"\x1b@" + raster(sys.argv[1]))
