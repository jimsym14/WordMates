#!/usr/bin/env python3
"""
Generate native neural MP3 audio clips for Phrasebook (150 Greek & Spanish exercises).

Reads PHRASEBOOK_EXERCISES from src/lib/play/phrasebook-data.ts via tsx, synthesizes
each exercise's `audioText` with Microsoft Edge Neural TTS (alternating Female / Male
native broadcasters per language), normalizes loudness via ffmpeg, and writes compact
mono 22 kHz 32 kbps MP3 files into public/audio/phrasebook/<id>.mp3.

All temporary files are written under /Volumes/CrucialX9/XcodeData/Temp (external SSD).

Usage:
  /Volumes/CrucialX9/XcodeData/Temp/edge-tts-venv/bin/python scripts/build-phrasebook-audio.py
"""

from __future__ import annotations

import asyncio
import json
import shutil
import subprocess
import sys
from pathlib import Path

import edge_tts

STUDIO_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = STUDIO_DIR / "public" / "audio" / "phrasebook"
TMP_DIR = Path("/Volumes/CrucialX9/XcodeData/Temp/phrasebook-audio-raw")
FFMPEG = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"

VOICE_MAP: dict[str, list[str]] = {
    "el": ["el-GR-AthinaNeural", "el-GR-NestorasNeural"],
    "es": ["es-ES-ElviraNeural", "es-MX-JorgeNeural"],
}


def ensure_external_ssd() -> None:
    if not Path("/Volumes/CrucialX9").exists():
        print("ERROR: /Volumes/CrucialX9 is not mounted!", file=sys.stderr)
        raise SystemExit(1)


def load_exercises() -> list[dict]:
    cmd = [
        "npx",
        "tsx",
        "-e",
        "import { PHRASEBOOK_EXERCISES } from './src/lib/play/phrasebook-data'; console.log(JSON.stringify(PHRASEBOOK_EXERCISES));",
    ]
    res = subprocess.run(cmd, cwd=STUDIO_DIR, capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def normalize_mp3(src: Path, dst: Path) -> None:
    cmd = [
        FFMPEG,
        "-y",
        "-loglevel",
        "error",
        "-i",
        str(src),
        "-ac",
        "1",
        "-ar",
        "22050",
        "-b:a",
        "32k",
        "-af",
        "loudnorm=I=-16:TP=-1.5:LRA=11",
        str(dst),
    ]
    subprocess.run(cmd, check=True)


async def synth_one(
    sem: asyncio.Semaphore,
    clip_id: str,
    text: str,
    voices: list[str],
    idx: int,
    force: bool,
) -> tuple[str, bool, str]:
    out_path = OUT_DIR / f"{clip_id}.mp3"
    if not force and out_path.exists() and out_path.stat().st_size > 1500:
        return clip_id, True, "cached"

    raw_path = TMP_DIR / f"{clip_id}.raw.mp3"
    async with sem:
        last_err = ""
        for attempt in range(5):
            voice = voices[(idx + attempt) % len(voices)]
            try:
                communicate = edge_tts.Communicate(text, voice)
                await communicate.save(str(raw_path))
                if raw_path.exists() and raw_path.stat().st_size > 800:
                    await asyncio.to_thread(normalize_mp3, raw_path, out_path)
                    raw_path.unlink(missing_ok=True)
                    if out_path.exists() and out_path.stat().st_size > 1500:
                        return clip_id, True, voice
                last_err = "empty audio output"
            except Exception as exc:  # noqa: BLE001
                last_err = f"{voice}: {exc}"
            await asyncio.sleep(0.8 * (attempt + 1))
        raw_path.unlink(missing_ok=True)
        return clip_id, False, last_err


async def main() -> int:
    ensure_external_ssd()
    force = "--force" in sys.argv
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    exercises = load_exercises()
    jobs: list[tuple[str, str, list[str], int]] = []
    for idx, ex in enumerate(exercises):
        lang = ex["lang"]
        if lang not in VOICE_MAP:
            print(f"ERROR: Unsupported language {lang} in {ex['id']}", file=sys.stderr)
            return 1
        jobs.append((ex["id"], ex["audioText"], VOICE_MAP[lang], idx))

    print(f"Generating {len(jobs)} neural MP3 clips for Phrasebook (Greek & Spanish)...")
    sem = asyncio.Semaphore(4)
    results = await asyncio.gather(
        *(synth_one(sem, clip_id, text, voices, idx, force) for clip_id, text, voices, idx in jobs)
    )

    ok = [r for r in results if r[1]]
    failed = [r for r in results if not r[1]]
    total_bytes = sum(p.stat().st_size for p in OUT_DIR.glob("*.mp3"))
    print(f"Done: {len(ok)}/{len(jobs)} clips ready ({total_bytes / (1024 * 1024):.2f} MB total).")
    if failed:
        print("FAILED clips:", file=sys.stderr)
        for clip_id, _, err in failed:
            print(f"  - {clip_id}: {err}", file=sys.stderr)
        return 1

    shutil.rmtree(TMP_DIR, ignore_errors=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
