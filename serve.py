"""Loopback static server with a status-only Bluetooth warm-up for macOS."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import subprocess
import sys
import threading
import time

host = "127.0.0.1:8610"
lock = threading.Lock()


def prepare():
    devices = json.loads(subprocess.check_output(
        ["blueutil", "--format", "json", "--paired"], timeout=4))
    printers = [d for d in devices if (d.get("name") or "").startswith("PT-D610BT")]
    if len(printers) != 1:
        return "Pair exactly one PT-D610BT first."
    # A stale Chrome RFCOMM request can win the race on a cold link.
    # Only retry a failed channel open, never a write or a print.
    for attempt in range(3):
        result = subprocess.run(["ptouch-bluetooth", "info"], capture_output=True,
                                text=True, timeout=15)
        if result.returncode == 0:
            # IOBluetooth returns before the RFCOMM close event reaches bluetoothd.
            time.sleep(0.35)
            return None
        if "Could not open Bluetooth channel" not in result.stderr:
            return result.stderr.strip() or "Check the printer display and tape."
        if attempt < 2:
            subprocess.run(["blueutil", "--disconnect", printers[0]["address"]],
                           check=True, timeout=5)
            time.sleep(0.6)
    return "Bluetooth channel busy. Close other connections to this printer."


class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/prepare":
            return self.send_error(404)
        if (self.headers.get("Host") != host or self.headers.get("Origin") != "http://" + host
                or self.headers.get("X-PTouch") != "status"):
            return self.send_error(403)
        if not lock.acquire(blocking=False):
            return self.send_error(409)
        try:
            try:
                error = prepare()
            except (subprocess.SubprocessError, ValueError, OSError):
                error = "Bluetooth setup failed. Check printer power and pairing."
            self.send_response(503 if error else 200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write((error or "Ready").encode())
        finally:
            lock.release()


if __name__ == "__main__":
    os.chdir(sys.argv[1])
    print("http://" + host, flush=True)
    ThreadingHTTPServer(("127.0.0.1", 8610), Handler).serve_forever()
