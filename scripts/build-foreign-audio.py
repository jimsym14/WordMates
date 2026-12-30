#!/usr/bin/env python3
"""
Generate native neural MP3 audio dispatches for Foreign Press (36 languages).

Reads src/lib/play/language-data.ts via tsx, synthesizes every sentence and word
trio with Microsoft Edge Neural TTS, normalizes loudness via ffmpeg, and writes
tiny mono 22 kHz 32 kbps MP3 clips into public/audio/foreign/:
  - <code>-s<idx>.mp3  (sentences)
  - <code>-w<idx>.mp3  (word trios)

Usage:
  /Volumes/CrucialX9/XcodeData/Temp/edge-tts-venv/bin/python scripts/build-foreign-audio.py
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import edge_tts

STUDIO_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = STUDIO_DIR / "public" / "audio" / "foreign"
TMP_DIR = Path("/Volumes/CrucialX9/XcodeData/Temp/foreign-audio-raw")
FFMPEG = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"

# Verified native Microsoft Neural voices (Female / Male alternating per clip)
VOICE_MAP: dict[str, list[str]] = {
    "el": ["el-GR-AthinaNeural", "el-GR-NestorasNeural"],
    "ja": ["ja-JP-NanamiNeural", "ja-JP-KeitaNeural"],
    "ko": ["ko-KR-SunHiNeural", "ko-KR-InJoonNeural"],
    "zh": ["zh-CN-XiaoxiaoNeural", "zh-CN-YunxiNeural"],
    "ar": ["ar-SA-ZariyahNeural", "ar-EG-ShakirNeural"],
    "he": ["he-IL-HilaNeural", "he-IL-AvriNeural"],
    "hi": ["hi-IN-SwaraNeural", "hi-IN-MadhurNeural"],
    "th": ["th-TH-PremwadeeNeural", "th-TH-NiwatNeural"],
    "ru": ["ru-RU-SvetlanaNeural", "ru-RU-DmitryNeural"],
    "ka": ["ka-GE-EkaNeural", "ka-GE-GiorgiNeural"],
    "hy": ["en-US-AvaMultilingualNeural", "en-US-EmmaMultilingualNeural"],
    "am": ["am-ET-MekdesNeural", "am-ET-AmehaNeural"],
    "es": ["es-ES-ElviraNeural", "es-MX-JorgeNeural"],
    "fr": ["fr-FR-YvetteNeural", "fr-FR-YvesNeural"],
    "it": ["it-IT-IsabellaNeural", "it-IT-DiegoNeural"],
    "pt": ["pt-BR-FranciscaNeural", "pt-BR-AntonioNeural"],
    "de": ["de-DE-TanjaNeural", "de-DE-ChristophNeural"],
    "nl": ["nl-NL-FennaNeural", "nl-NL-MaartenNeural"],
    "tr": ["tr-TR-EmelNeural", "tr-TR-AhmetNeural"],
    "vi": ["vi-VN-HoaiMyNeural", "vi-VN-NamMinhNeural"],
    "id": ["id-ID-GadisNeural", "id-ID-ArdiNeural"],
    "sw": ["sw-KE-ZuriNeural", "sw-KE-RafikiNeural"],
    "cy": ["cy-GB-NiaNeural", "cy-GB-AledNeural"],
    "pl": ["pl-PL-ZofiaNeural", "pl-PL-MarekNeural"],
    "sv": ["sv-SE-SofieNeural", "sv-SE-MattiasNeural"],
    "ro": ["ro-RO-AlinaNeural", "ro-RO-EmilNeural"],
    "no": ["nb-NO-PernilleNeural", "nb-NO-FinnNeural"],
    "da": ["da-DK-ChristelNeural", "da-DK-JeppeNeural"],
    "fi": ["fi-FI-NooraNeural", "fi-FI-HarriNeural"],
    "et": ["et-EE-AnuNeural", "et-EE-KertNeural"],
    "hu": ["hu-HU-NoemiNeural", "hu-HU-TamasNeural"],
    "cs": ["cs-CZ-VlastaNeural", "cs-CZ-AntoninNeural"],
    "hr": ["hr-HR-GabrijelaNeural", "hr-HR-SreckoNeural"],
    "ca": ["ca-ES-JoanaNeural", "ca-ES-EnricNeural"],
    "uk": ["uk-UA-PolinaNeural", "uk-UA-OstapNeural"],
    "fa": ["fa-IR-DilaraNeural", "fa-IR-FaridNeural"],
    # Deep Cuts (18 Indian, Indigenous & regional gems)
    "ta": ["ta-IN-PallaviNeural", "ta-IN-ValluvarNeural"],
    "ml": ["ml-IN-SobhanaNeural", "ml-IN-MidhunNeural"],
    "bn": ["bn-IN-TanishaaNeural", "bn-BD-PradeepNeural"],
    "gu": ["gu-IN-DhwaniNeural", "gu-IN-NiranjanNeural"],
    "ur": ["ur-PK-UzmaNeural", "ur-PK-AsadNeural"],
    "yue": ["zh-HK-HiuGaaiNeural", "zh-HK-WanLungNeural"],
    "fil": ["fil-PH-BlessicaNeural", "fil-PH-AngeloNeural"],
    "my": ["my-MM-NilarNeural", "my-MM-ThihaNeural"],
    "mn": ["mn-MN-YesuiNeural", "mn-MN-BataaNeural"],
    "ga": ["ga-IE-OrlaNeural", "ga-IE-ColmNeural"],
    "is": ["is-IS-GudrunNeural", "is-IS-GunnarNeural"],
    "mt": ["mt-MT-GraceNeural", "mt-MT-JosephNeural"],
    "sq": ["sq-AL-AnilaNeural", "sq-AL-IlirNeural"],
    "lv": ["lv-LV-EveritaNeural", "lv-LV-NilsNeural"],
    "zu": ["zu-ZA-ThandoNeural", "zu-ZA-ThembaNeural"],
    "af": ["af-ZA-AdriNeural", "af-ZA-WillemNeural"],
    "iu": ["iu-Cans-CA-SiqiniqNeural", "iu-Cans-CA-TaqqiqNeural"],
    "so": ["so-SO-UbaxNeural", "so-SO-MuuseNeural"],
}


def load_language_entries() -> list[dict]:
    cmd = [
        "npx",
        "tsx",
        "-e",
        "import { LANGUAGE_ENTRIES } from './src/lib/play/language-data'; console.log(JSON.stringify(LANGUAGE_ENTRIES));",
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
    code: str,
    clip_id: str,
    text: str,
    voices: list[str],
    idx: int,
    force: bool,
) -> tuple[str, bool, str]:
    out_path = OUT_DIR / f"{clip_id}.mp3"
    if not force and out_path.exists() and out_path.stat().st_size > 2000:
        return clip_id, True, "cached"

    raw_path = TMP_DIR / f"{clip_id}.raw.mp3"
    async with sem:
        last_err = ""
        for attempt in range(5):
            voice = voices[(idx + attempt) % len(voices)]
            try:
                communicate = edge_tts.Communicate(text, voice)
                await communicate.save(str(raw_path))
                if raw_path.exists() and raw_path.stat().st_size > 1000:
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
    force = "--force" in sys.argv
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    entries = load_language_entries()
    missing_voices = [e["code"] for e in entries if e["code"] not in VOICE_MAP]
    if missing_voices:
        print(f"ERROR: Missing VOICE_MAP entries for: {missing_voices}", file=sys.stderr)
        return 1

    jobs: list[tuple[str, str, str, list[str], int]] = []
    for entry in entries:
        code = entry["code"]
        voices = VOICE_MAP[code]
        for s_idx, sent in enumerate(entry["sentences"]):
            jobs.append((code, f"{code}-s{s_idx}", sent["text"], voices, s_idx))
        for w_idx, trio in enumerate(entry["wordTrios"]):
            # Pause cleanly between vocabulary words using a comma/ellipsis cadence
            spoken = "… ".join(trio["words"]) + "."
            jobs.append((code, f"{code}-w{w_idx}", spoken, voices, w_idx + 1))

    print(f"Generating {len(jobs)} neural MP3 clips across {len(entries)} languages...")
    sem = asyncio.Semaphore(4)
    results = await asyncio.gather(
        *(synth_one(sem, code, clip_id, text, voices, idx, force) for code, clip_id, text, voices, idx in jobs)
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
