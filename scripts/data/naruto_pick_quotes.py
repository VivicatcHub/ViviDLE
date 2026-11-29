"""Pick one EN/FR quote pair per Naruto character."""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import naruto_quotes as nq  # noqa: E402
import wiki  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
Q = json.load(open(os.path.join(HERE, ".cache/naruto_quotes.json")))
RAW = nq.RAW["data"]

# (en index, fr index) read and paired by hand: same line, refs missing or differing
MANUAL = {
    "Shisui Uchiha": (0, 0),
    "Kushina Uzumaki": (0, 0),
    "Orochimaru": (4, 4),
    "Tenten": (6, 0),
    "Hiruzen Sarutobi": (3, 4),
    "Kankurō": (1, 1),
    "Mei Terumi": (2, 1),
    "Utakata": (7, 7),
    "Pakkun": (0, 0),
    "Gamatatsu": (1, 1),
    "Gyūki": (0, 0),
    "White Zetsu": (1, 2),
}

# Pairs the automatic match got but that read badly or give the answer away
SKIP_AUTO = set()


def name_tokens(name):
    toks = re.findall(r"[A-Za-zŌōŪū]+", name)
    return {t.lower() for t in toks if len(t) > 2}


def score(pair, tokens):
    en = pair["en"]
    low = en.lower()
    s = 0
    if any(re.search(r"\b" + re.escape(t) + r"\b", low) for t in tokens):
        s += 100
    n = len(en)
    if n < 15:
        s += 30
    elif n > 220:
        s += 40 + (n - 220) / 10
    elif n > 140:
        s += 10
    if pair.get("match") == "chapter":
        s += 5
    if "(" in en or "[" in en or "White Zetsu:" in en:
        s += 20
    return s


def main():
    titles = [RAW[k]["title"] for k in MANUAL]
    en = wiki.pages("naruto-en", titles, props="revisions")
    out = {}
    for req, v in Q.items():
        title = RAW[req]["title"]
        if req in MANUAL:
            ei, fi = MANUAL[req]
            e = nq.en_quotes(wiki.wikitext(en[title]))[ei]["text"]
            f = nq.fr_quotes(RAW[req]["fr_wikitext"])[fi]["text"]
            out[req] = {"en": e, "fr": f, "how": "manual"}
            continue
        if req in SKIP_AUTO or not v["pairs"]:
            continue
        tokens = name_tokens(title)
        best = min(v["pairs"], key=lambda p: score(p, tokens))
        if score(best, tokens) >= 100:
            continue
        out[req] = {"en": best["en"], "fr": best["fr"], "how": best.get("match", "page")}
    json.dump(out, open(os.path.join(HERE, ".cache/naruto_quotes_picked.json"), "w"), ensure_ascii=False, indent=1)
    for k, v in out.items():
        print(f"## {k} [{v['how']}]\n   EN: {v['en']}\n   FR: {v['fr']}")
    print(len(out), "picked")


if __name__ == "__main__":
    main()
