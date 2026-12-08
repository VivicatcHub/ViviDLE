"""AniList: how many fans put each character in their favourites (the fan-popularity signal).

MyAnimeList's free API (Jikan) does not answer from here; AniList's public GraphQL API gives the
same kind of number, with no key.
"""
import sys

from .net import Progress

API = "https://graphql.anilist.co"

QUERY = """query($id:Int,$page:Int){ Media(id:$id){ characters(page:$page, perPage:50, sort:[FAVOURITES_DESC, ID]){
  pageInfo{ hasNextPage }
  edges{ node{ id favourites name{ full native alternative } } } } } }"""


def characters(http, media_ids):
    """[{"id", "favourites", "names"}] for every character of every listed work, deduplicated, by id."""
    seen = {}
    progress = Progress("AniList", len(media_ids))
    for media in media_ids:
        page = 1
        while True:
            # The public API allows about 30 requests a minute.
            data = http.post_json(API, {"query": QUERY, "variables": {"id": media, "page": page}}, delay=2.1)
            if data.get("errors"):
                print(f"\n  AniList {media}: {data['errors']}", file=sys.stderr)
                break
            block = data["data"]["Media"]["characters"]
            for edge in block["edges"]:
                node = edge["node"]
                names = [node["name"]["full"], *(node["name"]["alternative"] or [])]
                seen[node["id"]] = {
                    "id": node["id"],
                    "favourites": node["favourites"] or 0,
                    "names": [n.strip() for n in names if n and n.strip()],
                }
            if not block["pageInfo"]["hasNextPage"]:
                break
            page += 1
        progress.step(str(media))
    progress.end()
    return [seen[k] for k in sorted(seen)]
