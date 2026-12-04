#!/usr/bin/env python3
"""Create missing listening mp3 files from data/content.json.

Uses the same Edge neural voices as Wordlink (default en-US-JennyNeural, rate -15%).
Existing files are left alone. Append a lesson in data/content.json, then run:

    python3 listening/build_audio.py

Pass --check to verify dates and files without calling the network.
Pass --force to record every clip again.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def dest_for(rel: str) -> Path:
    rel = str(rel).replace("\\", "/").lstrip("/")
    parts = rel.split("/")
    if not rel.endswith(".mp3") or ".." in parts or not parts:
        raise SystemExit("audio path must be a relative mp3: %s" % rel)
    path = (ROOT / rel).resolve()
    if ROOT.resolve() not in path.parents:
        raise SystemExit("audio path escapes listening/: %s" % rel)
    return path


def iter_clips(node, voice_default: str):
    if isinstance(node, dict):
        if "audio" in node:
            script = node.get("speak") or node.get("text")
            if not script:
                raise SystemExit("missing speak/text for %s" % node.get("audio"))
            yield node["audio"], str(script), node.get("voice") or voice_default
        if node.get("answer_audio"):
            script = node.get("answer_speak")
            if not script:
                raise SystemExit("missing answer_speak for %s" % node.get("answer_audio"))
            yield node["answer_audio"], str(script), node.get("voice") or voice_default
        for value in node.values():
            if isinstance(value, (dict, list)):
                yield from iter_clips(value, voice_default)
    elif isinstance(node, list):
        for value in node:
            yield from iter_clips(value, voice_default)


def check_records(data: dict) -> None:
    for key in ("interviews", "rounds"):
        seen = set()
        for item in data.get(key) or []:
            item_id = str(item.get("id") or "")
            if not item_id or item_id in seen:
                raise SystemExit("%s needs a unique id" % key)
            seen.add(item_id)
            date = str(item.get("date") or "")
            if not DATE.match(date):
                raise SystemExit("%s %s needs date YYYY-MM-DD" % (key, item_id))


def load() -> tuple[dict, str, list[tuple[str, str, str]]]:
    path = ROOT / "data" / "content.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    check_records(data)
    voice = (data.get("meta") or {}).get("voice") or "en-US-JennyNeural"
    rate = (data.get("meta") or {}).get("rate") or "-15%"
    clips = list(iter_clips(data, voice))
    paths = [clip[0] for clip in clips]
    if len(paths) != len(set(paths)):
        raise SystemExit("duplicate audio path in content.json")
    return data, rate, clips


def validate_files(clips: list[tuple[str, str, str]]) -> list[str]:
    bad = []
    for rel, _text, _voice in clips:
        path = dest_for(rel)
        if not path.is_file() or path.stat().st_size < 800:
            bad.append(rel)
            continue
        head = path.read_bytes()[:3]
        if head != b"ID3" and head[0] != 0xFF:
            bad.append(rel)
    return bad


async def synthesize(clips, rate: str, force: bool) -> None:
    import edge_tts

    sem = asyncio.Semaphore(3)

    async def one(rel: str, text: str, voice: str) -> str:
        path = dest_for(rel)
        if path.is_file() and path.stat().st_size > 800 and not force:
            return "skip"
        path.parent.mkdir(parents=True, exist_ok=True)
        async with sem:
            comm = edge_tts.Communicate(text, voice, rate=rate)
            await comm.save(str(path))
        print("wrote", rel)
        return "ok"

    results = await asyncio.gather(*(one(rel, text, voice) for rel, text, voice in clips), return_exceptions=True)
    failed = []
    for clip, result in zip(clips, results):
        if isinstance(result, Exception):
            print("fail", clip[0], result, file=sys.stderr)
            failed.append(clip)
    if failed:
        raise SystemExit("%d clips failed" % len(failed))


def main() -> None:
    parser = argparse.ArgumentParser(description="Build listening mp3 files from content.json")
    parser.add_argument("--check", action="store_true", help="verify dates and mp3 files only")
    parser.add_argument("--force", action="store_true", help="record every clip again")
    args = parser.parse_args()
    _data, rate, clips = load()
    print("%d clips, rate %s" % (len(clips), rate))
    if args.check:
        bad = validate_files(clips)
        if bad:
            print("missing or invalid:\n" + "\n".join(bad), file=sys.stderr)
            raise SystemExit(1)
        print("ok")
        return
    asyncio.run(synthesize(clips, rate, args.force))
    bad = validate_files(clips)
    if bad:
        print("missing or invalid after build:\n" + "\n".join(bad), file=sys.stderr)
        raise SystemExit(1)
    print("ok", len(clips))


if __name__ == "__main__":
    main()
