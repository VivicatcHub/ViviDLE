"""Load the running dev server in Chromium, report broken images and console errors, screenshot."""
import asyncio
import glob
import json
import os
import sys

from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5199"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache/shots")
os.makedirs(OUT, exist_ok=True)

PAGES = [
    "/naruto/vivre-card", "/onepiece/vivre-card",
    "/naruto/game/classic/easy", "/onepiece/game/classic/easy",
    "/naruto/game/value/easy", "/onepiece/game/value/easy",
    "/naruto/game/blurred/easy", "/onepiece/game/zoomed/easy",
    "/naruto/game/classic/hard", "/onepiece/game/blurred/hard",
]


async def main():
    exe = glob.glob(os.path.expanduser("~/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell"))
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=exe[0] if exe else None)
        report = {}
        for path in PAGES:
            ctx = await browser.new_context(viewport={"width": 1280, "height": 900}, locale="fr-FR")
            page = await ctx.new_page()
            errors = []
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            await page.goto(BASE + path, wait_until="networkidle")
            await page.wait_for_timeout(2500)
            # scroll the vivre card so lazy images load
            for _ in range(6):
                await page.mouse.wheel(0, 2500)
                await page.wait_for_timeout(400)
            await page.wait_for_timeout(1500)
            imgs = await page.evaluate("""() => [...document.images].map(i => ({src: i.currentSrc || i.src, ok: i.complete && i.naturalWidth > 0, done: i.complete}))""")
            bgs = await page.evaluate("""() => [...document.querySelectorAll('[style*="background-image"]')].map(e => e.style.backgroundImage)""")
            heading = await page.evaluate("() => document.body.innerText.slice(0, 400)")
            await page.evaluate("window.scrollTo(0,0)")
            name = path.strip("/").replace("/", "_")
            await page.screenshot(path=os.path.join(OUT, name + ".png"))
            broken = [i["src"] for i in imgs if i["done"] and not i["ok"]]
            report[path] = {"images": len(imgs), "loaded": sum(i["ok"] for i in imgs), "broken": broken[:5],
                            "pending": sum(1 for i in imgs if not i["done"]), "bg": bgs[:2], "errors": errors[:5],
                            "text": heading.replace("\n", " | ")[:300]}
            print(path, json.dumps(report[path], ensure_ascii=False))
            await ctx.close()
        await browser.close()


asyncio.run(main())
