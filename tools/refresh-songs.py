#!/usr/bin/env python3
"""
Refresh the saved LBMM Radio song lists.

Reads each LBMM playlist from YouTube's public playlist page, tidies the titles
into "Artist" + "Song", and writes js/songs.js, which the site uses for the
Songs list under the player.

Run it from the site folder whenever a playlist changes on YouTube:

    python3 tools/refresh-songs.py

The playlist IDs come from the CHANNELS list below. Keep them in step with
LBMM_CHANNELS in js/site.js.
"""
import json
import re
import sys
import urllib.request
from pathlib import Path

CHANNELS = [
    "PLXQeJm9ZPN7A",   # LBMM Radio
    # "PL...",         # KLBM, the museum's second station: add its playlist ID here
]

OUT = Path(__file__).resolve().parent.parent / "js" / "songs.js"

# Channel or uploader names that should read as the real artist name
ARTIST_ALIASES = {
    "snoopdoggtv": "Snoop Dogg",
    "thengdb": "Nitty Gritty Dirt Band",
    "blonded": "Frank Ocean",
    "war": "WAR",
    "the pyramids": "The Pyramids",
    "spike jones": "Spike Jones and His City Slickers",
    "spike jones and his city slickers": "Spike Jones and His City Slickers",
    "carpenters": "The Carpenters",
}

# Per-video fixes for titles the rules above can't sort out: video ID -> (artist, song).
# Use None for the artist to leave it blank when we don't know it yet.
FIXES = {
    "B0ERxfxD4eA": ("Professor Longhair", "Tell Me Pretty Baby (Live)"),
    "jTuNUZEFBJk": ("Marilyn Horne", "Carmen"),
    "il6j7g6KuBs": ("WAR", "River Niger"),
    "ERJYiK02t-A": ("Mike Cook featuring Harold Ray Brown", "Feeling Allright"),
    "x3qGq9Fq16o": ("Mike Cook", "In Tha Rain"),
    "U-OhVdbjA14": ("Natural Hi-Fi featuring Michael Cook", "Intuition"),
}

# Songs that are in a playlist more than once but should be listed once:
# hidden video ID -> the video ID that stays on the list. Both still play.
SAME_SONG = {
    "zLydq310_C4": "XeIQtJiucK0",   # WAR "Galaxy": list the short version (4:48), not the 7:26 one
}

# Bits of YouTube titles that are noise on a radio song list
NOISE = re.compile(
    r"\s*[\(\[][^\)\]]*(official|video|audio|lyric|visuali[sz]er|remaster|hd|4k|hq|explicit|clean|"
    r"version|edit|mv|music video|from|live at|performance|feat\.?[^\)\]]*remix)[^\)\]]*[\)\]]",
    re.I,
)


def fetch(list_id):
    url = "https://www.youtube.com/playlist?list=" + list_id
    req = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        "Accept-Language": "en-US,en;q=0.9",
    })
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def initial_data(html):
    m = re.search(r"var ytInitialData\s*=\s*(\{.*?\});\s*</script>", html, re.S)
    if not m:
        sys.exit("Could not find the playlist data on the YouTube page.")
    return json.loads(m.group(1))


def walk(node, key):
    if isinstance(node, dict):
        if key in node:
            yield node[key]
        for v in node.values():
            yield from walk(v, key)
    elif isinstance(node, list):
        for v in node:
            yield from walk(v, key)


def text(obj):
    if not obj:
        return ""
    if "simpleText" in obj:
        return obj["simpleText"]
    return "".join(r.get("text", "") for r in obj.get("runs", []))


def entries(d):
    """Yield (videoId, title, channel) in playlist order. YouTube has used two page formats."""
    for r in walk(d, "playlistVideoRenderer"):          # older format
        if r.get("videoId") and r.get("isPlayable") is not False:
            yield r["videoId"], text(r.get("title")), text(r.get("shortBylineText"))
    for r in walk(d, "lockupViewModel"):                # newer format
        if r.get("contentType") != "LOCKUP_CONTENT_TYPE_VIDEO" or not r.get("contentId"):
            continue
        md = r.get("metadata", {}).get("lockupMetadataViewModel", {})
        title = md.get("title", {}).get("content", "")
        channel = ""
        try:
            rows = md["metadata"]["contentMetadataViewModel"]["metadataRows"]
            channel = rows[0]["metadataParts"][0]["text"]["content"]
        except (KeyError, IndexError, TypeError):
            pass
        yield r["contentId"], title, channel


def tidy(raw, channel):
    t = raw.strip()
    for _ in range(3):
        t = NOISE.sub("", t).strip()
    t = re.sub(r"\s*\|\s*.*$", "", t)            # "Song | Channel extras"
    t = re.sub(r"\s{2,}", " ", t).strip(" -–—·")
    artist, song = "", t
    m = re.match(r"^(.+?)\s+[-–—]\s+(.+)$", t)
    if m:
        artist, song = m.group(1).strip(), m.group(2).strip()
    else:
        artist = re.sub(r"\s*-\s*Topic$|VEVO$|\s*Official$", "", channel or "", flags=re.I).strip()
    song = song.strip(' "“”')
    song = re.sub(r"\s+([?!.,])", r"\1", song)          # "Name) ?" -> "Name)?"
    song = re.sub(r"\.(wmv|mp4|avi|mov)$", "", song, flags=re.I)
    song = re.sub(r"\s*\(\d{4}\)$", "", song)           # trailing "(1977)"
    artist = ARTIST_ALIASES.get(artist.lower(), artist)
    return artist, song


def main():
    data = {}
    for list_id in CHANNELS:
        d = initial_data(fetch(list_id))
        items, seen = [], set()
        for vid, raw, channel in entries(d):
            if vid in seen:
                continue
            seen.add(vid)
            artist, song = tidy(raw, channel)
            if vid in FIXES:
                fa, song = FIXES[vid]
                artist = fa or ""
            items.append({"id": vid, "a": artist, "t": song})
        keep = {it["id"]: it for it in items}
        for hide, show in SAME_SONG.items():
            if hide in keep and show in keep:
                keep[show].setdefault("also", []).append(hide)
        items = [it for it in items if not (it["id"] in SAME_SONG and SAME_SONG[it["id"]] in keep)]
        if len(items) >= 100:
            print(f"Note: {list_id} shows 100+ videos; only the first 100 were read.")
        data[list_id] = items
        print(f"{list_id}: {len(items)} songs")

    body = json.dumps(data, ensure_ascii=False, indent=1)
    OUT.write_text(
        "/* LBMM Radio song lists. Generated by tools/refresh-songs.py; edits here are\n"
        "   overwritten the next time it runs. Order matches each YouTube playlist. */\n"
        "window.LBMM_SONGS = " + body + ";\n",
        encoding="utf-8",
    )
    print("Wrote", OUT)


if __name__ == "__main__":
    main()
