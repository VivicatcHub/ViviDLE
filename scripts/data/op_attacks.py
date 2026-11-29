"""Find the romanised (FR wiki convention) name of each signature attack via EN {{Nihongo}}."""
import json, os, re, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mwparserfromhell as mwp
import wiki
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = json.load(open(os.path.join(HERE, ".cache/op_raw.json")))

def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()

def nihongo(text):
    out = []
    for t in mwp.parse(text).filter_templates():
        if str(t.name).strip().lower() != "nihongo":
            continue
        ps = [mwp.parse(str(p.value)).strip_code().strip() for p in t.params if not p.showkey]
        if len(ps) >= 3:
            out.append((ps[0], ps[2]))
    return out

def lookup(attacks):
    titles = [RAW[k]["title"] for k in attacks]
    subs = wiki.pages("onepiece-en", [t + "/Abilities and Powers" for t in titles] + titles, props="revisions")
    res = {}
    for k, atk in attacks.items():
        t = RAW[k]["title"]
        pairs = nihongo(wiki.wikitext(subs[t + "/Abilities and Powers"])) + nihongo(wiki.wikitext(subs[t]))
        want = norm(atk)
        hit = None
        for en, ro in pairs:
            if norm(en) == want:
                hit = (en, ro); break
        if not hit:
            for en, ro in pairs:
                if want and (want in norm(en) or norm(en) in want) and len(norm(en)) > 4:
                    hit = (en, ro); break
        res[k] = {"attack": atk, "en": hit[0] if hit else None, "romaji": hit[1] if hit else None}
    return res

if __name__ == "__main__":
    cur = json.load(open(os.path.join(HERE, "../../public/data/onepiece/characters.json")))
    attacks = {c["name"]: c["signatureAttack"] for c in cur if c.get("signatureAttack")}
    extra = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {}
    attacks.update(extra)
    r = lookup(attacks)
    json.dump(r, open(os.path.join(HERE, ".cache/op_attacks.json"), "w"), ensure_ascii=False, indent=1)
    for k, v in r.items():
        print(f"{k[:22]:22} {v['attack'][:38]:38} -> {str(v['en'])[:40]:40} | {v['romaji']}")
