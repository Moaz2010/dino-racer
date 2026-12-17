"""Checks the Unreal kit on any machine (no Unreal needed):

    python unreal-kit/tools/check_kit.py

1. Every CSV parses, has the header structs.json expects, and every cell fits its UE type.
2. Every editor script compiles (python -m py_compile).
3. The grid logic in build_test_track.py (course layout + placement rule) on 300 random courses, with a fake
   `unreal` module: no overlapping cells, no touching except the parent cell, finish cell last.
4. Every .glb in unreal-kit/assets has a valid glTF binary header.
"""
import csv
import json
import os
import random
import re
import struct
import sys
import types
from unittest import mock

KIT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
problems = []

NUM = r"-?\d+(\.\d+)?"
TYPE_RE = {
    "Float": re.compile(rf"^{NUM}$"),
    "Integer": re.compile(r"^-?\d+$"),
    "Boolean": re.compile(r"^(true|false)$"),
    "Name": re.compile(r"^[A-Za-z0-9_]+$"),
    "String": re.compile(r"^.*$", re.S),
    "LinearColor": re.compile(rf"^\(R={NUM},G={NUM},B={NUM},A={NUM}\)$"),
    "Vector": re.compile(rf"^\(X={NUM},Y={NUM},Z={NUM}\)$"),
    "Array of Float": re.compile(rf"^\(({NUM})(,{NUM})*\)$"),
    "Array of LinearColor": re.compile(rf"^\(\(R={NUM},G={NUM},B={NUM},A={NUM}\)(,\(R={NUM},G={NUM},B={NUM},A={NUM}\))*\)$"),
}


def check_csv():
    with open(os.path.join(KIT, "data", "structs.json"), encoding="utf-8") as fh:
        defs = json.load(fh)
    for name, d in defs.items():
        path = os.path.join(KIT, "data", d["table"] + ".csv")
        with open(path, encoding="utf-8", newline="") as fh:
            rows = list(csv.reader(fh))
        header, body = rows[0], rows[1:]
        want = ["Name"] + [f[0] for f in d["fields"]]
        if header != want:
            problems.append(f"{d['table']}: header mismatch")
        names = set()
        for r in body:
            if len(r) != len(header):
                problems.append(f"{d['table']} row {r[0]}: {len(r)} cells, expected {len(header)}")
                continue
            if r[0] in names:
                problems.append(f"{d['table']}: duplicate row {r[0]}")
            names.add(r[0])
            for (field, ftype, _), value in zip(d["fields"], r[1:]):
                if not TYPE_RE[ftype].match(value):
                    problems.append(f"{d['table']} {r[0]}.{field} = {value!r} is not a valid {ftype}")
        print(f"  {d['table']}.csv: {len(body)} rows x {len(header) - 1} fields, struct {name}")


def check_scripts():
    folder = os.path.join(KIT, "scripts")
    for f in sorted(os.listdir(folder)):
        if f.endswith(".py"):
            try:
                with open(os.path.join(folder, f), encoding="utf-8") as fh:
                    compile(fh.read(), f, "exec")  # same syntax check as py_compile, without writing a .pyc
                print(f"  {f}: compiles")
            except py_compile.PyCompileError as err:
                problems.append(f"{f}: {err}")


def check_grid():
    fake = mock.MagicMock()
    sys.modules["unreal"] = fake
    src = open(os.path.join(KIT, "scripts", "build_test_track.py"), encoding="utf-8").read()
    src = src.rsplit("\nmain()", 1)[0]  # load the functions without running the build
    ns = {"__name__": "check"}
    exec(compile(src, "build_test_track.py", "exec"), ns)
    pieces = ns["FALLBACK_PIECES"]
    n_cells = []
    for seed in range(300):
        cells, placed = ns["make_course"](pieces, random.Random(seed))
        seen = {}
        for i, c in enumerate(cells):
            key = (c["x"], c["y"])
            if key in seen:
                problems.append(f"seed {seed}: cell {i} overlaps cell {seen[key]}")
            seen[key] = i
        for i, c in enumerate(cells):
            for d in range(4):
                j = seen.get((c["x"] + ns["DX"][d], c["y"] + ns["DY"][d]))
                if j is not None and abs(i - j) > 1:
                    problems.append(f"seed {seed}: cells {i} and {j} touch")
        if not cells[-1]["finish"] or any(c["finish"] for c in cells[:-1]):
            problems.append(f"seed {seed}: finish cell not last")
        n_cells.append(len(cells))
    print(f"  grid: 300 courses, {min(n_cells)} to {max(n_cells)} cells, placement rule holds")
    del sys.modules["unreal"]


def check_glb():
    folder = os.path.join(KIT, "assets")
    files = [f for f in sorted(os.listdir(folder)) if f.endswith(".glb")]
    for f in files:
        with open(os.path.join(folder, f), "rb") as fh:
            magic, version, length = struct.unpack("<III", fh.read(12))
            size = os.path.getsize(os.path.join(folder, f))
        if magic != 0x46546C67 or version != 2 or length != size:
            problems.append(f"{f}: bad glb header")
    print(f"  assets: {len(files)} .glb files with valid headers")


print("Dino Racer Unreal kit check")
check_csv()
check_scripts()
check_grid()
check_glb()
if problems:
    print("\nPROBLEMS:")
    for p in problems:
        print("  -", p)
    sys.exit(1)
print("\nAll checks passed.")
