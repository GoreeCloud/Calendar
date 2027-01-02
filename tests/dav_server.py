# SPDX-License-Identifier: AGPL-3.0-or-later
"""Calendars in databases, kept in step over a real CalDAV server with a connection that breaks.

    python3 tests/dav_server.py KEEP [SEED] [ROUNDS]

KEEP is built from engine/keep.codi. It needs the package radicale, which runs on this computer only. Between the program and
the server stands a small relay that cuts connections before or after the server has heard them, and answers with faults.
"""
import base64
import http.client
import os
import random
import re
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

USER, PASSWORD = "family", "only for this test"


class Relay(threading.Thread):
    """Passes each connection on, or breaks it."""

    def __init__(self, to, rng):
        super().__init__(daemon=True)
        self.to, self.rng, self.faults, self.broken, self.heard = to, rng, 0.0, 0, []
        self.socket = socket.create_server(("127.0.0.1", 0))
        self.port = self.socket.getsockname()[1]

    def run(self):
        while True:
            side, _ = self.socket.accept()
            threading.Thread(target=self.serve, args=(side, self.rng.random()), daemon=True).start()

    def serve(self, side, luck):
        with side:
            data = b""
            while b"\r\n\r\n" not in data:
                piece = side.recv(65536)
                if not piece:
                    return
                data += piece
            head, body = data.split(b"\r\n\r\n", 1)
            length = int((re.search(rb"(?i)content-length: *(\d+)", head) or [0, 0])[1])
            while len(body) < length:
                body += side.recv(65536)
            self.heard.append(head.decode())
            if luck < self.faults / 3:
                self.broken += 1
                return
            if luck < self.faults / 2:
                self.broken += 1
                side.sendall(b"HTTP/1.1 503 Service Unavailable\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                return
            with socket.create_connection(("127.0.0.1", self.to)) as server:
                server.sendall(re.sub(rb"(?im)^connection: .*\r\n", b"", head + b"\r\n") + b"Connection: close\r\n\r\n" + body)
                answer = b""
                while piece := server.recv(65536):
                    answer += piece
            if luck < self.faults:
                self.broken += 1
                side.sendall(answer[: self.rng.randrange(len(answer))])
                return
            side.sendall(answer)


def calendar(*events):
    return "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:test\r\n" + "".join(events) + "END:VCALENDAR\r\n"


def event(uid, title, place=""):
    return f"BEGIN:VEVENT\r\nUID:{uid}\r\nDTSTAMP:20270102T000000Z\r\nSUMMARY:{title}\r\n" + (f"LOCATION:{place}\r\n" if place else "") + "DTSTART:20270114T160000Z\r\nDTEND:20270114T170000Z\r\nEND:VEVENT\r\n"


class Device:
    def __init__(self, keep, folder, name, url):
        self.start, self.file = [keep, str(folder / f"{name}.db"), url, USER], folder / f"{name}.ics"

    def run(self, *what, password=PASSWORD, ok=True):
        r = subprocess.run([*self.start, *what], capture_output=True, text=True, timeout=120, env={"CALENDAR_PASSWORD": password})
        assert (r.returncode == 0) == ok, (what, r.stdout[-300:], r.stderr[-300:])
        assert PASSWORD not in r.stdout + r.stderr
        return r.stdout if ok else r.stderr

    def text(self):
        return self.run("show").replace("\r\n", "\n").rstrip("\n").replace("\n", "\r\n") + "\r\n"

    def change(self, work):
        before = self.text()
        after = work(before)
        assert before != after
        self.file.write_bytes(after.encode())
        self.run("take", str(self.file))

    def titles(self):
        return sorted(re.findall(r"SUMMARY:(.*?)\r\n", self.text()))


def main():
    keep, seed, rounds = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1, int(sys.argv[3]) if len(sys.argv) > 3 else 40
    rng = random.Random(seed)
    with tempfile.TemporaryDirectory() as name:
        folder = Path(name)
        (folder / "users").write_text(f"{USER}:{PASSWORD}\n")
        with socket.create_server(("127.0.0.1", 0)) as s:
            port = s.getsockname()[1]
        server = subprocess.Popen([sys.executable, "-m", "radicale", "--config", "", "--server-hosts", f"127.0.0.1:{port}", "--auth-type", "htpasswd", "--auth-htpasswd-filename", str(folder / "users"),
                                   "--auth-htpasswd-encryption", "plain", "--auth-delay", "0", "--storage-filesystem-folder", str(folder / "data"), "--logging-level", "critical"])
        try:
            sign = {"Authorization": "Basic " + base64.b64encode(f"{USER}:{PASSWORD}".encode()).decode()}

            def direct(method, path, body=None, **headers):
                c = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
                c.request(method, path, body, {**sign, **headers})
                r = c.getresponse()
                return r.status, r.read().decode()

            for _ in range(100):
                try:
                    assert direct("MKCALENDAR", "/family/our%20plans/")[0] == 201
                    break
                except ConnectionError:
                    time.sleep(0.1)
            relay = Relay(port, rng)
            relay.start()
            url = f"http://127.0.0.1:{relay.port}/family/our%20plans/"
            a, b = Device(keep, folder, "a", url), Device(keep, folder, "b", url)

            # What the server does not accept changes nothing here.
            a.change(lambda _: calendar(event("swim", "Swim"), event("odd / näme?", "Yoga & tea"), event("taco", "Taco night")))
            assert "user name or password" in a.run("sync", password="wrong", ok=False)
            assert "no calendar at this address" in Device(keep, folder, "c", url.replace("our", "no")).run("sync", ok=False)
            assert "can not be reached" in Device(keep, folder, "d", "http://127.0.0.1:1/x/").run("sync", ok=False)
            assert a.run("sync").startswith("0 came, 3 sent") or a.titles() == ["Swim", "Taco night", "Yoga & tea"]
            b.run("sync")
            assert b.titles() == ["Swim", "Taco night", "Yoga & tea"]

            # Two people change one event.
            a.change(lambda t: t.replace("SUMMARY:Swim", "SUMMARY:Dive"))
            b.change(lambda t: t.replace("SUMMARY:Swim", "LOCATION:Pool\r\nSUMMARY:Swim"))
            for d in (a, b, a):
                d.run("sync")
            assert "SUMMARY:Dive" in a.text() and "LOCATION:Pool" in a.text() and a.run("clashes").strip() == "[]"
            a.change(lambda t: t.replace("Taco night", "Taco evening"))
            b.change(lambda t: t.replace("Taco night", "Pizza night"))
            a.run("sync")
            assert '"clashes": 1' in b.run("sync") and "the title" in b.run("clashes")
            b.run("settle", "taco.ics", "both", "pizza")
            b.run("sync")
            a.run("sync")
            assert a.titles() == b.titles() == ["Dive", "Pizza night", "Taco evening", "Yoga & tea"]

            # Another program writes, and an event with a file name of its own comes.
            assert direct("PUT", "/family/our%20plans/from%20phone.ics", calendar(event("phone", "From the phone")), **{"Content-Type": "text/calendar"})[0] == 201
            a.run("sync")
            a.change(lambda t: t.replace("From the phone", "Changed here"))
            a.run("sync")
            assert "Changed here" in direct("GET", "/family/our%20plans/from%20phone.ics")[1]

            # Many changes over a bad connection. Each device goes on from what it has saved.
            failures = 0
            for n in range(rounds):
                relay.faults = rng.choice((0, 0.05, 0.15, 0.45))
                d = rng.choice((a, b))
                d.change(lambda t: re.sub(r"SUMMARY:Dive[^\r]*", f"SUMMARY:Dive {n}", t).replace("END:VCALENDAR", event(f"many-{n}", f"Many {n}") + "END:VCALENDAR") if rng.random() < 0.7 else
                         re.sub(r"BEGIN:VEVENT\r\nUID:many-(?:(?!END:VEVENT)[^])*?END:VEVENT\r\n".replace("[^]", r"[\s\S]"), "", t, count=1).replace("PRODID", "X-A:b\r\nPRODID"))
                r = subprocess.run([*d.start, "sync"], capture_output=True, text=True, timeout=120, env={"CALENDAR_PASSWORD": PASSWORD})
                if r.returncode:
                    failures += 1
                    assert any(w in r.stderr for w in ("can not be reached", "has a fault right now")), r.stderr
                else:
                    for c in re.findall(r'"href": "([^"]*)"', d.run("clashes")):
                        d.run("settle", c, rng.choice(("mine", "theirs")), "")
            relay.faults = 0
            for d in (a, b, a, b, a):
                d.run("sync")
                for c in re.findall(r'"href": "([^"]*)"', d.run("clashes")):
                    d.run("settle", c, "mine", "")
            there = sorted(re.findall(r"SUMMARY:(.*?)\r?\n", direct("GET", "/family/our%20plans/")[1]))
            assert a.titles() == b.titles() == there, (a.titles(), b.titles(), there)
            assert len(set(there)) == len(there) and "0 came, 0 sent" in a.run("sync") and failures and relay.broken

            # If nearly everything is gone on the server, a person is asked.
            count = len(there)
            a.change(lambda t: t.replace("END:VCALENDAR", "".join(event(f"more-{i}", f"More {i}") for i in range(20)) + "END:VCALENDAR"))
            a.run("sync")
            b.run("sync")
            assert direct("DELETE", "/family/our%20plans/")[0] == 200 and direct("MKCALENDAR", "/family/our%20plans/")[0] == 201
            assert "seem to be deleted" in b.run("sync", ok=False) and len(b.titles()) == count + 20
            b.run("sync", "sure")
            assert b.titles() == []
            assert all("Authorization: Basic" in h for h in relay.heard)
            print(f"two databases agree with Radicale: {rounds} changes with seed {seed}, {relay.broken} broken connections, {failures} attempts that had to go on later")
        finally:
            server.send_signal(signal.SIGTERM)
            server.wait(10)


if __name__ == "__main__":
    main()
