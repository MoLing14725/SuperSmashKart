#!/usr/bin/env python3
"""Package a static web export for ShortGame."""
import argparse
from pathlib import Path
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED

EXTENSIONS = set("""
.html .js .mjs .css .json .png .jpg .jpeg .gif .webp .avif .svg .ico .mp3 .ogg
.wav .m4a .aac .flac .mp4 .webm .ogv .woff .woff2 .ttf .otf .wasm .glb .gltf .bin .txt
""".split())
MIB = 1024 ** 2


def pack(root, output):
    if output.is_relative_to(root):
        raise ValueError("Write the ZIP outside the build directory.")
    if not (root / "index.html").is_file() or not (root / "index.html").read_text(encoding="utf-8-sig").strip():
        raise ValueError("Build a web export with a nonempty index.html at its root.")
    if (root / "room.json").is_file() != (root / "room.server.js").is_file():
        raise ValueError("Platform multiplayer requires both room.json and room.server.js.")
    names = []
    total = 0
    for file in sorted(root.rglob("*")):
        name = file.relative_to(root)
        if file.name == ".DS_Store":
            continue
        if file.is_symlink() or any(part.startswith(".") or part == "node_modules" for part in name.parts):
            raise ValueError(f"Remove the non-build entry {name}")
        if file.is_dir():
            continue
        if (not file.is_file() or file.suffix.lower() not in EXTENSIONS
                or any(char == "\\" or ord(char) < 32 for char in str(name))):
            raise ValueError(f"Unsupported build file {name}")
        size = file.stat().st_size
        if str(name) in ("room.json", "room.server.js", "score.server.js", "account.server.js") and size > 64 * 1024:
            raise ValueError(f"{name} exceeds 64 KiB.")
        total += size
        names.append(name)
        if total > 300 * MIB or len(names) > 5000:
            raise ValueError("Build exceeds 300 MiB unpacked or 5,000 files.")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as temporary:
        zipped = Path(temporary.name)
    try:
        with ZipFile(zipped, "w", ZIP_DEFLATED) as archive:
            for name in names:
                archive.write(root / name, name.as_posix())
        if zipped.stat().st_size > 100 * MIB:
            raise ValueError("ZIP exceeds 100 MiB.")
        zipped.replace(output)
    finally:
        zipped.unlink(missing_ok=True)
    print(f"Packed {len(names)} files, {total} bytes unpacked: {output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("build", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    try:
        pack(args.build.resolve(), args.output.resolve())
    except (OSError, ValueError) as error:
        parser.exit(1, f"Cannot package the game: {error}\n")
