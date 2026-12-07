"""Drive a browser from the command line for manual or scripted testing.

Setup (once):
    pip install playwright
    python -m playwright install chromium

Usage:
    python scripts/browser.py                      # open a Chromium window, interactive prompt
    python scripts/browser.py --headless           # same, no window
    python scripts/browser.py --cdp 9222           # attach to your own Chrome (see below)
    python scripts/browser.py --run "goto /public/index.html; screenshot home.png"
    python scripts/browser.py --file tests/login.txt

To attach to your everyday Chrome, close it fully and restart it with:
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --remote-debugging-port=9222 --user-data-dir=%TEMP%\\chrome-debug

Relative URLs resolve against --base (default http://127.0.0.1:8000).
Type `help` at the prompt for the command list. A failing command in --run/--file
mode stops the run and exits with status 1, so it can be used in CI-style checks.
"""

from __future__ import annotations

import argparse
import json
import shlex
import sys
from urllib.parse import urljoin

try:
    from playwright.sync_api import Error as PWError
    from playwright.sync_api import Page, sync_playwright
except ImportError:
    sys.exit("Playwright is missing. Run: pip install playwright && python -m playwright install chromium")

HELP = """\
Navigation
  goto <url>               open a URL (relative paths use --base)
  back | forward | reload
  url | title              print current URL / page title
Interaction
  click <selector>
  fill <selector> <text>   replace an input's value
  type <selector> <text>   type key by key
  press <key> [selector]   e.g. press Enter, press Tab #email
  select <selector> <value>
  check <selector> | uncheck <selector>
  hover <selector>
Inspection
  text [selector]          visible text (default: body)
  html [selector]          outer HTML
  count <selector>         number of matches
  links                    list links on the page
  eval <js>                run JavaScript, print the result
  console                  print console messages captured so far
Assertions (fail the run in --run/--file mode)
  expect-text <text>       page body contains text
  expect-url <fragment>    current URL contains fragment
  expect-visible <selector>
Waiting
  wait <ms>
  wait-for <selector>
Tabs and files
  tabs                     list open tabs
  tab <n>                  switch to tab n
  newtab [url]
  screenshot [file] [--full]
Other
  help | quit
Selectors are Playwright selectors: CSS (#id, .cls), text=Login, role=button[name="Save"].
Quote arguments with spaces: fill #name "Jane Doe"
"""


class AssertionFailed(Exception):
    pass


class Driver:
    def __init__(self, page: Page, base: str):
        self.page = page
        self.base = base.rstrip("/") + "/"
        self.console: list[str] = []
        self._watch(page)

    def _watch(self, page: Page) -> None:
        page.on("console", lambda m: self.console.append(f"[{m.type}] {m.text}"))
        page.on("pageerror", lambda e: self.console.append(f"[pageerror] {e}"))

    def _url(self, target: str) -> str:
        if "://" in target or target.startswith(("about:", "data:")):
            return target
        return urljoin(self.base, target.lstrip("/"))

    def run(self, line: str) -> bool:
        """Run one command. Returns False when the user asked to quit."""
        line = line.strip()
        if not line or line.startswith("#"):
            return True
        parts = shlex.split(line, posix=True)
        cmd, args = parts[0].lower(), parts[1:]
        p = self.page

        def need(n: int) -> None:
            if len(args) < n:
                raise ValueError(f"'{cmd}' needs {n} argument(s); type 'help'")

        if cmd in ("quit", "exit"):
            return False
        elif cmd == "help":
            print(HELP)
        elif cmd == "goto":
            need(1)
            resp = p.goto(self._url(args[0]))
            print(f"{resp.status if resp else '-'} {p.url}")
        elif cmd == "back":
            p.go_back()
            print(p.url)
        elif cmd == "forward":
            p.go_forward()
            print(p.url)
        elif cmd == "reload":
            p.reload()
            print(p.url)
        elif cmd == "url":
            print(p.url)
        elif cmd == "title":
            print(p.title())
        elif cmd == "click":
            need(1)
            p.click(args[0])
        elif cmd == "fill":
            need(2)
            p.fill(args[0], " ".join(args[1:]))
        elif cmd == "type":
            need(2)
            p.locator(args[0]).press_sequentially(" ".join(args[1:]))
        elif cmd == "press":
            need(1)
            if len(args) > 1:
                p.press(args[1], args[0])
            else:
                p.keyboard.press(args[0])
        elif cmd == "select":
            need(2)
            p.select_option(args[0], args[1])
        elif cmd == "check":
            need(1)
            p.check(args[0])
        elif cmd == "uncheck":
            need(1)
            p.uncheck(args[0])
        elif cmd == "hover":
            need(1)
            p.hover(args[0])
        elif cmd == "text":
            print(p.inner_text(args[0] if args else "body"))
        elif cmd == "html":
            sel = args[0] if args else "html"
            print(p.locator(sel).first.evaluate("e => e.outerHTML"))
        elif cmd == "count":
            need(1)
            print(p.locator(args[0]).count())
        elif cmd == "links":
            links = p.eval_on_selector_all(
                "a[href]", "els => els.map(e => [e.innerText.trim(), e.href])"
            )
            for text, href in links:
                print(f"{text[:40]:40}  {href}")
        elif cmd == "eval":
            need(1)
            result = p.evaluate(" ".join(args))
            print(json.dumps(result, indent=2, default=str))
        elif cmd == "console":
            print("\n".join(self.console) or "(no console messages)")
        elif cmd == "expect-text":
            need(1)
            text = " ".join(args)
            if text not in p.inner_text("body"):
                raise AssertionFailed(f"page does not contain {text!r}")
            print("ok")
        elif cmd == "expect-url":
            need(1)
            if args[0] not in p.url:
                raise AssertionFailed(f"URL {p.url!r} does not contain {args[0]!r}")
            print("ok")
        elif cmd == "expect-visible":
            need(1)
            if not p.locator(args[0]).first.is_visible():
                raise AssertionFailed(f"{args[0]!r} is not visible")
            print("ok")
        elif cmd == "wait":
            need(1)
            p.wait_for_timeout(float(args[0]))
        elif cmd == "wait-for":
            need(1)
            p.wait_for_selector(args[0])
        elif cmd == "tabs":
            for i, tab in enumerate(p.context.pages):
                mark = "*" if tab is p else " "
                print(f"{mark}{i}: {tab.title()[:50]}  {tab.url}")
        elif cmd == "tab":
            need(1)
            self.page = p.context.pages[int(args[0])]
            self.page.bring_to_front()
            print(self.page.url)
        elif cmd == "newtab":
            self.page = p.context.new_page()
            self._watch(self.page)
            if args:
                self.page.goto(self._url(args[0]))
            print(self.page.url)
        elif cmd == "screenshot":
            full = "--full" in args
            names = [a for a in args if a != "--full"]
            path = names[0] if names else "screenshot.png"
            p.screenshot(path=path, full_page=full)
            print(f"saved {path}")
        else:
            raise ValueError(f"unknown command '{cmd}'; type 'help'")
        return True


def split_script(text: str) -> list[str]:
    lines: list[str] = []
    for raw in text.splitlines():
        lines.extend(part for part in raw.split(";") if part.strip())
    return lines


def main() -> int:
    ap = argparse.ArgumentParser(description="Control a browser for testing.")
    ap.add_argument("--base", default="http://127.0.0.1:8000", help="base URL for relative paths")
    ap.add_argument("--cdp", metavar="PORT_OR_URL", help="attach to a running Chrome (e.g. 9222)")
    ap.add_argument("--headless", action="store_true", help="launch without a window")
    ap.add_argument("--slowmo", type=int, default=0, help="ms delay between actions")
    ap.add_argument("--timeout", type=int, default=10000, help="action timeout in ms")
    ap.add_argument("--run", help="commands separated by ';'")
    ap.add_argument("--file", help="file with one command per line")
    ap.add_argument("--keep-open", action="store_true", help="drop into the prompt after --run/--file")
    opts = ap.parse_args()

    script: list[str] = []
    if opts.file:
        with open(opts.file, encoding="utf-8-sig") as fh:
            script += split_script(fh.read())
    if opts.run:
        script += split_script(opts.run)

    with sync_playwright() as pw:
        if opts.cdp:
            endpoint = opts.cdp if "://" in opts.cdp else f"http://127.0.0.1:{opts.cdp}"
            browser = pw.chromium.connect_over_cdp(endpoint)
            context = browser.contexts[0] if browser.contexts else browser.new_context()
            page = context.pages[0] if context.pages else context.new_page()
            print(f"attached to {endpoint} ({len(context.pages)} tab(s))")
        else:
            browser = pw.chromium.launch(headless=opts.headless, slow_mo=opts.slowmo)
            context = browser.new_context()
            page = context.new_page()
        context.set_default_timeout(opts.timeout)
        drv = Driver(page, opts.base)

        status = 0
        for line in script:
            print(f"> {line.strip()}")
            try:
                if not drv.run(line):
                    break
            except (PWError, AssertionFailed, ValueError, IndexError) as exc:
                print(f"FAIL: {exc}", file=sys.stderr)
                status = 1
                break

        if not script or opts.keep_open:
            print("Browser ready. Type 'help' for commands, 'quit' to exit.")
            while True:
                try:
                    line = input("browser> ")
                except (EOFError, KeyboardInterrupt):
                    print()
                    break
                try:
                    if not drv.run(line):
                        break
                except (PWError, AssertionFailed, ValueError, IndexError) as exc:
                    print(f"error: {exc}")

        # Detach from the user's Chrome without closing it; close our own browser.
        if not opts.cdp:
            browser.close()
        return status


if __name__ == "__main__":
    sys.exit(main())
