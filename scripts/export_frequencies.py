"""One-time script: export English word frequencies for the game server.

Run it with:   pip install wordfreq   then   python3 scripts/export_frequencies.py

It writes server/frequencies.json, a map of word -> Zipf score (0 to 8,
higher = more common). The Node server loads that file at startup, so the
game itself never runs Python. Accents are removed from the keys so that
"déjà" and "deja" find the same entry, matching how the server cleans answers.
"""
import json
import unicodedata
from pathlib import Path

from wordfreq import top_n_list, zipf_frequency

MAX_WORDS = 500_000


def strip_accents(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def main() -> None:
    scores: dict[str, float] = {}
    for word in top_n_list("en", MAX_WORDS, wordlist="large"):
        key = strip_accents(word.lower())
        # Keep only plain words: letters, digits and apostrophes.
        if not key or not all(ch.isalnum() or ch == "'" for ch in key):
            continue
        z = round(zipf_frequency(word, "en", wordlist="large"), 2)
        if z > scores.get(key, -1):
            scores[key] = z
    out = Path(__file__).resolve().parent.parent / "server" / "frequencies.json"
    out.write_text(json.dumps(scores, separators=(",", ":"), ensure_ascii=False))
    print(f"Wrote {len(scores):,} words to {out}")


if __name__ == "__main__":
    main()
