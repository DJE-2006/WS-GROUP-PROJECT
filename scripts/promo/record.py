import base64, json, math, os, shutil, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
BASE = os.environ.get("DEMO_BASE", "http://localhost/WS101-PROJECT")
TAG = sys.argv[1] if len(sys.argv) > 1 else "take"
OUT = HERE / "out" / TAG
FRAMES = OUT / "frames"
DUR = json.loads((HERE / "out" / "durations.json").read_text())
STUDENT = {
    "name": os.environ.get("DEMO_NAME", "Maria Santos"),
    "email": os.environ.get("DEMO_EMAIL", "maria.santos@cleartrack.test"),
    "sno": os.environ.get("DEMO_SNO", "2024-00458"),
    "pw": "Clear2024",
}

MARK_SVG = ('<svg viewBox="0 0 32 32"><path d="M9 17l5 5 9-11" fill="none" stroke="white" '
            'stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>')
CARD_CSS = """
body{margin:0;height:100vh;display:grid;place-items:center;background:#f5f5f3;
 font-family:system-ui,"Segoe UI",sans-serif;color:#1c1c1a;overflow:hidden}
.wrap{text-align:center;transform:translateY(-30px)}
.mark{width:88px;height:88px;border-radius:20px;background:#b0122a;display:grid;place-items:center;
 margin:0 auto 28px;animation:pop .8s cubic-bezier(.22,1,.36,1) both}
.mark svg{width:52px;height:52px}
.mark path{stroke-dasharray:30;stroke-dashoffset:30;animation:draw .6s .55s ease forwards}
h1{font-size:68px;line-height:1.05;margin:0;letter-spacing:-1.5px;animation:rise .8s .25s cubic-bezier(.22,1,.36,1) both}
p{font-size:24px;color:#4f4f4b;margin:16px 0 0;animation:rise .8s .45s cubic-bezier(.22,1,.36,1) both}
.rule{width:64px;height:4px;border-radius:2px;background:#b0122a;margin:28px auto 0;
 transform-origin:center;animation:grow .7s .7s cubic-bezier(.22,1,.36,1) both}
@keyframes pop{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes rise{from{transform:translateY(18px);opacity:0}to{transform:none;opacity:1}}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
"""
CARDS = {
    "intro": f'<div class="wrap"><div class="mark">{MARK_SVG}</div><h1>ClearTrack</h1>'
             f'<p>Student clearance, tracked online</p><div class="rule"></div></div>',
    "outro": f'<div class="wrap"><div class="mark">{MARK_SVG}</div><h1>Clearance, made simple.</h1>'
             f'<p>ClearTrack &middot; WS 101 Final Project</p><div class="rule"></div></div>',
}

CURSOR_JS = """
window.addEventListener('DOMContentLoaded', () => {
  const c = document.createElement('div');
  c.id = 'demo-cursor';
  c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 3L19 12L12 13L9 20L5 3Z" fill="white" stroke="#1c1c1a" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  c.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;left:-60px;top:-60px;width:26px;height:26px;transition:transform .12s;filter:drop-shadow(1px 2px 2px rgba(0,0,0,.3))';
  document.body.appendChild(c);
  document.addEventListener('mousemove', e => { c.style.left = (e.clientX - 5) + 'px'; c.style.top = (e.clientY - 3) + 'px'; });
  document.addEventListener('mousedown', e => {
    c.style.transform = 'scale(.82)';
    const r = document.createElement('div');
    r.style.cssText = `position:fixed;z-index:2147483646;pointer-events:none;left:${e.clientX - 18}px;top:${e.clientY - 18}px;width:36px;height:36px;border-radius:50%;border:3px solid rgba(176,18,42,.55);transform:scale(.3);opacity:1;transition:transform .45s cubic-bezier(.22,1,.36,1),opacity .45s`;
    document.body.appendChild(r);
    requestAnimationFrame(() => { r.style.transform = 'scale(1.4)'; r.style.opacity = '0'; });
    setTimeout(() => r.remove(), 600);
  });
  document.addEventListener('mouseup', () => { c.style.transform = ''; });
});
"""

SCROLL_JS = """async ([to, ms]) => {
  const from = window.scrollY, t0 = performance.now();
  await new Promise(done => {
    const step = now => {
      const k = Math.min(1, (now - t0) / ms);
      const e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      window.scrollTo(0, from + (to - from) * e);
      k < 1 ? requestAnimationFrame(step) : done();
    };
    requestAnimationFrame(step);
  });
}"""


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    FRAMES.mkdir(parents=True)
    frames, marks = [], []
    mouse = {"x": 640.0, "y": 360.0}

    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1.5)
        context.add_init_script(CURSOR_JS)
        context.route(f"{BASE}/__promo/*", lambda route: route.fulfill(
            content_type="text/html",
            body=f"<!doctype html><html><head><meta charset='utf-8'><style>{CARD_CSS}</style></head>"
                 f"<body>{CARDS[route.request.url.rsplit('/', 1)[1]]}</body></html>"))
        page = context.new_page()
        cdp = context.new_cdp_session(page)

        def on_frame(params):
            ts = params.get("metadata", {}).get("timestamp") or time.time()
            name = f"f{len(frames):05d}.jpg"
            (FRAMES / name).write_bytes(base64.b64decode(params["data"]))
            frames.append([ts, name])
            cdp.send("Page.screencastFrameAck", {"sessionId": params["sessionId"]})

        cdp.on("Page.screencastFrame", on_frame)

        def wait(sec):
            page.wait_for_timeout(int(sec * 1000))

        def scene(sid):
            t = time.time()
            marks.append({"id": sid, "t": t})
            print(f"scene {sid}")
            return t

        def hold(t0, sid, extra=0.6):
            remain = t0 + DUR[sid] + 0.25 + extra - time.time()
            if remain > 0:
                wait(remain)

        def glide(x, y, sec=0.7):
            sx, sy = mouse["x"], mouse["y"]
            n = max(12, int(sec * 45))
            for i in range(1, n + 1):
                k = i / n
                e = 0.5 - math.cos(math.pi * k) / 2
                page.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e)
                page.wait_for_timeout(int(sec * 1000 / n))
            mouse["x"], mouse["y"] = x, y

        def center(selector):
            el = page.locator(selector).first
            el.wait_for(state="visible", timeout=5000)
            box = el.bounding_box()
            if not box:
                raise RuntimeError(f"no box for {selector}")
            return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2

        def click(selector, sec=0.7, pause=0.25):
            x, y = center(selector)
            glide(x, y, sec)
            wait(pause)
            page.mouse.down()
            wait(0.08)
            page.mouse.up()
            wait(0.3)

        def type_into(selector, text, delay=55):
            click(selector, sec=0.45, pause=0.1)
            page.locator(selector).press_sequentially(text, delay=delay)
            wait(0.35)

        def goto(url):
            page.goto(url, wait_until="networkidle")
            page.mouse.move(mouse["x"], mouse["y"])

        def scroll_to(y, ms):
            page.evaluate(SCROLL_JS, [y, ms])

        goto(f"{BASE}/__promo/intro")
        page.mouse.move(-40, -40)
        mouse["x"], mouse["y"] = 1100.0, 650.0
        cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 92,
                                          "maxWidth": 1920, "maxHeight": 1080, "everyNthFrame": 1})
        page.reload(wait_until="networkidle")

        t = scene("intro")
        hold(t, "intro", extra=1.0)

        goto(f"{BASE}/public/index.html")
        wait(0.8)
        t = scene("login")
        for li in range(1, 5):
            x, y = center(f".auth-intro li:nth-child({li})")
            glide(x - 120, y, 0.5)
            wait(0.35)
        x, y = center("#login-form")
        glide(x, y, 0.8)
        hold(t, "login", extra=0.4)

        t = scene("register")
        wait(0.6)
        click("#tab-register")
        wait(0.6)
        hold(t, "register", extra=0.3)

        t = scene("details")
        type_into("#reg-name", STUDENT["name"], delay=40)
        type_into("#reg-email", STUDENT["email"], delay=28)
        type_into("#reg-student-no", STUDENT["sno"], delay=55)
        hold(t, "details", extra=0.3)

        t = scene("password")
        type_into("#reg-password", STUDENT["pw"], delay=55)
        type_into("#reg-confirm", STUDENT["pw"], delay=55)
        x, y = center("#register-form button[type=submit]")
        glide(x, y, 0.6)
        hold(t, "password", extra=0.2)

        t = scene("created")
        click("#register-form button[type=submit]", sec=0.2, pause=0.1)
        page.locator(".toast").first.wait_for(state="visible", timeout=5000)
        if page.locator("#login-email").input_value() != STUDENT["email"]:
            raise RuntimeError("login email not prefilled after register")
        x, y = center("#login-email")
        glide(x + 60, y, 0.8)
        hold(t, "created", extra=0.5)

        t = scene("signin")
        type_into("#login-password", STUDENT["pw"], delay=55)
        click("#login-form button[type=submit]")
        page.wait_for_url("**/dashboard.html", timeout=8000)
        page.get_by_text("Overall progress").wait_for(timeout=8000)
        page.wait_for_load_state("networkidle")
        page.mouse.move(mouse["x"], mouse["y"])
        hold(t, "signin", extra=0.4)

        t = scene("dashboard")
        x, y = center("h1")
        glide(x, y + 30, 0.7)
        wait(0.4)
        x, y = center("text=Overall progress")
        glide(x + 200, y + 40, 0.8)
        wait(0.6)
        for label in ["Approved", "Pending review", "Rejected", "Not submitted"]:
            x, y = center(f'text="{label}"')
            glide(x, y - 25, 0.45)
            wait(0.3)
        hold(t, "dashboard", extra=0.3)

        t = scene("requirements")
        req_y = page.evaluate("() => document.evaluate(\"//h2[normalize-space()='Requirements']\", document, null, 9, null).singleNodeValue.getBoundingClientRect().top + scrollY - 90")
        scroll_to(req_y, 1400)
        x, y = center("text=Pay miscellaneous fees")
        glide(x, y, 0.7)
        wait(0.5)
        x, y = center("text=\"Not submitted\" >> nth=1")
        glide(x, y, 0.7)
        wait(0.6)
        max_y = page.evaluate("() => document.documentElement.scrollHeight - innerHeight")
        scroll_to(max_y, 2600)
        wait(0.4)
        hold(t, "requirements", extra=0.6)

        mouse["x"], mouse["y"] = -40.0, -40.0
        goto(f"{BASE}/__promo/outro")
        t = scene("outro")
        hold(t, "outro", extra=2.2)
        end = time.time()
        cdp.send("Page.stopScreencast")
        wait(0.3)
        browser.close()

    (OUT / "timeline.json").write_text(json.dumps({"frames": frames, "marks": marks, "end": end,
                                                   "student": STUDENT["email"]}, indent=0))
    print(f"frames={len(frames)} first_ts={frames[0][0]:.3f} first_mark={marks[0]['t']:.3f} end={end:.3f}")


if __name__ == "__main__":
    main()
