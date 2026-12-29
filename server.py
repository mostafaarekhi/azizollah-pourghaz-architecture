import json
import re
import sqlite3
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
import os

ROOT = Path(__file__).resolve().parent
DATABASE = Path(os.environ.get("CONSULT_DB", ROOT / "consultations.sqlite3"))
KINDS = {"طراحی معماری و نما", "طراحی فضای داخلی", "بازسازی و بهسازی"}
PUBLIC = {"/", "/app.js"} | {"/" + f.name for f in ROOT.glob("*.html")} | {
    "/assets/" + f.name for f in (ROOT / "assets").iterdir() if f.is_file()
}


class Site(SimpleHTTPRequestHandler):
    def send_head(self):
        if urlsplit(self.path).path not in PUBLIC:
            self.send_error(404)
            return None
        return super().send_head()

    def do_POST(self):
        if self.path != "/api/consultations":
            return self.send_error(404)
        length = self.headers.get("Content-Length", "")
        if not length.isdecimal() or not 0 < int(length) <= 48000:
            return self.send_error(413)
        try:
            fields = parse_qs(self.rfile.read(int(length)).decode(), max_num_fields=10)
        except (UnicodeError, ValueError):
            return self.send_error(400)
        values = [fields.get(key, [""])[0].strip() for key in ("name", "phone", "city", "kind", "area", "note")]
        name, phone, city, kind, area, note = values
        phone = phone.translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789"))
        if not (0 < len(name) <= 100 and re.fullmatch(r"09[0-9]{9}", phone)
                and 0 < len(city) <= 100 and kind in KINDS and len(area) <= 24 and len(note) <= 2500):
            return self.send_error(400)
        reference = uuid.uuid4().hex[:12].upper()
        try:
            with sqlite3.connect(DATABASE) as db:
                db.execute("CREATE TABLE IF NOT EXISTS requests (reference TEXT PRIMARY KEY, created TEXT DEFAULT CURRENT_TIMESTAMP, name TEXT, phone TEXT, city TEXT, kind TEXT, area TEXT, note TEXT)")
                db.execute("INSERT INTO requests(reference,name,phone,city,kind,area,note) VALUES(?,?,?,?,?,?,?)", (reference,name,phone,city,kind,area,note))
        except sqlite3.Error:
            return self.send_error(503)
        self.send_response(201)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({"reference": reference}).encode())


if __name__ == "__main__":
    os.chdir(ROOT)
    ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", "8136"))), Site).serve_forever()
