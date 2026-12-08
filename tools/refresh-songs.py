#!/usr/bin/env python3
"""
Refresh the saved LBMM Radio song lists.

Reads each LBMM playlist from YouTube's public playlist page, tidies the titles
into "Artist" + "Song", and writes js/songs.js. Every entry is kept, repeats too.

The site reads the live playlist from YouTube itself, so new songs show up in the
Songs list without running this. songs.js just gives them tidy names and lets the
list show before the player loads. Run it now and then to bake in new titles:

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
    "jNn_UoI97GU": ("The Carpenters", "Please Mr. Postman"),
    "WbmxfvXdABM": ("The Carpenters", "(They Long to Be) Close to You"),
    "4nO4W1_jea8": ("The Carpenters", "Yesterday Once More"),
    "WtzaZcPKhyA": ("The Carpenters", "Sing"),           # YouTube title is "13 - Sing"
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
    """Return (videoId, title, channel) in playlist order, repeats included.
    YouTube has used two page formats; read whichever one the page uses."""
    old = list(old_entries(d))
    return old if old else list(new_entries(d))


def old_entries(d):
    for r in walk(d, "playlistVideoRenderer"):
        if r.get("videoId") and r.get("isPlayable") is not False:
            yield r["videoId"], text(r.get("title")), text(r.get("shortBylineText"))


def new_entries(d):
    for r in walk(d, "lockupViewModel"):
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
        items = []
        for vid, raw, channel in entries(d):
            artist, song = tidy(raw, channel)
            if vid in FIXES:
                fa, song = FIXES[vid]
                artist = fa or ""
            items.append({"id": vid, "a": artist, "t": song})
        if len(items) >= 100:
            print(f"Note: {list_id} shows 100+ videos; only the first 100 were read.")
        data[list_id] = items
        print(f"{list_id}: {len(items)} songs")

    body = json.dumps(data, ensure_ascii=False, indent=1)
    OUT.write_text(
        "/* LBMM Radio song lists. Generated by tools/refresh-songs.py; edits here are\n"
        "   overwritten the next time it runs. Order matches each YouTube playlist. */\n"
        "window.LBMM_SONGS = " + body + ";\n"
        "/* Used by the site to tidy titles of songs added since this file was made */\n"
        "window.LBMM_ARTIST_ALIASES = " + json.dumps(ARTIST_ALIASES, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )
    print("Wrote", OUT)


if __name__ == "__main__":
    main()
