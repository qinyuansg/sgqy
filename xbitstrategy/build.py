#!/usr/bin/env python3
"""Build the XbitStrategy site.

    python3 build.py

Writes
    dist/                         the multi-page site, ready for any static host
    XbitStrategy-preview.html     the whole site in one self-contained file

Only the Python standard library is needed. All copy lives in this file; styles and
interactions live in src/styles.css and src/app.js.
"""
import base64
import hashlib
import html
import json
import math
import pathlib
import shutil

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
PREVIEW = ROOT / "XbitStrategy-preview.html"

SITE_URL = "https://xbitstrategy.com"
# Where the enquiry form is sent (a POST with form fields, answered with JSON), for example
# a Formspree or Basin endpoint. While this is empty the live form tells people it is not
# connected instead of pretending to send.
FORM_ENDPOINT = ""

E = html.escape


# --------------------------------------------------------------------------- icons
def _svg(path, extra=""):
    return ('<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" '
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + extra + '>' + path + '</svg>')


ARROW = _svg('<path d="M3.5 10h13M11 4.5l5.5 5.5-5.5 5.5"/>')
ARROW_BACK = _svg('<path d="M16.5 10h-13M9 4.5L3.5 10 9 15.5"/>')
BTN_ICO = '<span class="btn-ico">' + ARROW + ARROW + '</span>'
CHIP_ICONS = {
    "Market Entry": _svg('<circle cx="10" cy="10" r="7.5"/><path d="M12.8 7.2l-1.6 4-4 1.6 1.6-4z"/>'),
    "Web3 Strategy": _svg('<rect x="2.5" y="7" width="6" height="6" rx="1"/><rect x="11.5" y="7" width="6" height="6" rx="1"/><path d="M8.5 10h3"/>'),
    "XbitStudio · Applied AI": _svg('<path d="M10 2.5c.4 4.2 3.3 7.1 7.5 7.5-4.2.4-7.1 3.3-7.5 7.5-.4-4.2-3.3-7.1-7.5-7.5 4.2-.4 7.1-3.3 7.5-7.5z"/>'),
    "Not sure yet": _svg('<circle cx="10" cy="10" r="7.5"/><path d="M7.8 8a2.3 2.3 0 114 1.5c-.8.7-1.7 1.1-1.7 2.2M10 14.4v.1"/>'),
}


def n(v):
    return ("%.1f" % v).rstrip("0").rstrip(".")


# --------------------------------------------------------------------------- instruments
def ins_compass():
    cx, cy = 160, 120
    minor, major = "", ""
    for i in range(72):
        a = math.radians(i * 5)
        big, mid = i % 18 == 0, i % 6 == 0
        r1, r2 = 92, 92 - (11 if big else 7 if mid else 3.5)
        seg = "M%s %sL%s %s" % (n(cx + r1 * math.sin(a)), n(cy - r1 * math.cos(a)), n(cx + r2 * math.sin(a)), n(cy - r2 * math.cos(a)))
        if big or mid:
            major += seg
        else:
            minor += seg
    markets = [(286, 152), (38, 84), (62, 200)]
    dots = "".join('<circle class="l" cx="%d" cy="%d" r="3.5"/>' % m for m in markets)
    return (
        '<svg class="ins ins--compass" viewBox="0 0 320 240" aria-hidden="true">'
        '<circle class="l dim" cx="160" cy="120" r="98"/>'
        '<path class="l dim" d="' + minor + '"/><path class="l b" d="' + major + '"/>'
        '<circle class="l" cx="160" cy="120" r="72"/>'
        '<g class="spin"><circle class="l dim" cx="160" cy="120" r="54" stroke-dasharray="2 6"/></g>'
        '<path class="l dim" d="M160 52V188M92 120H228"/>'
        '<text x="160" y="63" text-anchor="middle">N</text><text class="dim" x="216" y="123" text-anchor="middle">E</text>'
        '<text class="dim" x="160" y="183" text-anchor="middle">S</text><text class="dim" x="104" y="123" text-anchor="middle">W</text>'
        + dots +
        '<path class="l b route" d="M169 109L229 31"/>'
        '<circle class="l b pulse" cx="232" cy="28" r="5"/><circle class="node" cx="232" cy="28" r="2.8"/>'
        '<g class="needle needle--idle"><path d="M160 60L167 120H153Z" fill="#fff"/><path class="l b" d="M160 180L167 120H153Z"/></g>'
        '<circle class="core" cx="160" cy="120" r="5"/><circle class="node" cx="160" cy="120" r="1.6"/>'
        '<text class="bearing" x="300" y="224" text-anchor="end">038°</text>'
        '</svg>'
    )


def _cube(cx, cy, i, cls=""):
    w, h, d = 30, 17, 36
    tx, ty = cx, cy - d / 2 - h
    rx, ry = cx + w, cy - d / 2
    bx, by = cx, cy - d / 2 + h
    lx, ly = cx - w, cy - d / 2
    top = "M%s %sL%s %sL%s %sL%s %sZ" % tuple(n(v) for v in (tx, ty, rx, ry, bx, by, lx, ly))
    left = "M%s %sL%s %sL%s %sL%s %sZ" % tuple(n(v) for v in (lx, ly, bx, by, bx, by + d, lx, ly + d))
    right = "M%s %sL%s %sL%s %sL%s %sZ" % tuple(n(v) for v in (rx, ry, bx, by, bx, by + d, rx, ry + d))
    return ('<g class="cube%s" style="--i:%d"><path class="l f" d="%s"/><path class="l f2" d="%s"/>'
            '<path class="l b top" d="%s"/></g>') % ((" " + cls) if cls else "", i, left, right, top)


def ins_chain():
    xs, cy = [72, 160, 248], 118
    links = ""
    for a, b in zip(xs, xs[1:]):
        links += '<path class="l b" d="M%d %dH%d"/><circle class="node" cx="%d" cy="%d" r="1.8"/><circle class="node" cx="%d" cy="%d" r="1.8"/>' % (a + 30, cy, b - 30, a + 30, cy, b - 30, cy)
    shadows = "".join('<ellipse class="f" cx="%d" cy="182" rx="36" ry="6"/>' % x for x in xs)
    cubes = "".join(_cube(x, cy, i) for i, x in enumerate(xs))
    nxt = ('<g class="cube--next"><path class="l b" d="M278 %dH306" stroke-dasharray="3 4"/>' % cy) + _cube(336, cy, 3) + '</g>'
    pulse = ('<circle class="node" r="2.8" opacity="0"><animateMotion dur="4s" repeatCount="indefinite" path="M14 %dH306" keyPoints="0;1;1" keyTimes="0;.62;1" calcMode="linear"/>'
             '<animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.05;.56;.62;1" dur="4s" repeatCount="indefinite"/></circle>') % cy
    return ('<svg class="ins ins--chain" viewBox="0 0 320 240" aria-hidden="true">' + shadows
            + '<g class="chain"><path class="l dim" d="M14 %dH42" stroke-dasharray="2 5"/>' % cy + links + pulse + cubes + nxt + '</g></svg>')


def ins_neural():
    ins = [(70, y) for y in (72, 120, 168)]
    hid = [(160, y) for y in (50, 97, 143, 190)]
    out = [(250, y) for y in (97, 143)]
    edges = "".join("M%d %dL%d %d" % (a + b) for a in ins for b in hid) + "".join("M%d %dL%d %d" % (a + b) for a in hid for b in out)
    stubs = "".join("M34 %dH58" % y for _, y in ins) + "".join("M262 %dH288" % y for _, y in out)
    routes = [(0, 1, 0, 2.6, 0), (1, 0, 0, 3.1, .7), (2, 2, 1, 2.8, 1.3), (1, 3, 1, 3.4, .3), (0, 2, 0, 3.0, 1.9), (2, 1, 1, 2.5, 2.4), (1, 2, 0, 2.9, 3.0)]
    sig = ""
    for a, h, o, dur, begin in routes:
        p = "M%d %dL%d %dL%d %d" % (ins[a] + hid[h] + out[o])
        sig += ('<circle class="node" r="2.1" opacity="0"><animateMotion dur="%ss" begin="%ss" repeatCount="indefinite" path="%s"/>'
                '<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.08;.9;1" dur="%ss" begin="%ss" repeatCount="indefinite"/></circle>') % (dur, begin, p, dur, begin)
    nodes = ""
    for i, (x, y) in enumerate(ins + hid + out[1:]):
        nodes += '<circle class="core" cx="%d" cy="%d" r="5.5"/><circle class="node neuron" style="--i:%d" cx="%d" cy="%d" r="1.7"/>' % (x, y, i, x, y)
    x, y = out[0]
    spark = ('<circle class="core" cx="%d" cy="%d" r="9"/><path class="node spark" d="M%d %dQ%d %d %d %dQ%d %d %d %dQ%d %d %d %dQ%d %d %d %dZ"/>'
             % (x, y, x, y - 15, x, y, x + 15, y, x, y, x, y + 15, x, y, x - 15, y, x, y, x, y - 15))
    return ('<svg class="ins ins--neural" viewBox="0 0 320 240" aria-hidden="true"><path class="l dim" d="' + edges + '"/>'
            '<path class="l" d="' + stubs + '"/>' + sig + nodes + spark + '</svg>')


def ins_scale():
    return (
        '<svg class="ins ins--scale" viewBox="0 0 160 160" aria-hidden="true">'
        '<path class="l f" d="M80 60L99 126H61Z"/><path class="l b" d="M48 126H112"/>'
        '<g class="beam"><path class="l b" d="M30 56H130"/>'
        '<g class="pan"><path class="l" d="M30 56L15 94M30 56L45 94"/><path class="l b" d="M11 94H49"/><rect class="l f3" x="21" y="76" width="18" height="18"/></g>'
        '<g class="pan"><path class="l" d="M130 56L115 94M130 56L145 94"/><path class="l b" d="M111 94H149"/>'
        '<rect class="l f2" x="122" y="86" width="16" height="8"/><rect class="l f2" x="122" y="78" width="16" height="8"/><rect class="l f2" x="122" y="70" width="16" height="8"/></g>'
        '</g><circle class="core" cx="80" cy="56" r="4.5"/><circle class="node" cx="80" cy="56" r="1.5"/></svg>'
    )


def ins_globe():
    R = 46
    mer = ""
    for phase in (0, 60, 120):
        vals = ";".join(n(R * abs(math.sin(math.radians(phase + 360 * j / 36)))) for j in range(37))
        mer += '<ellipse class="l" cx="80" cy="80" rx="%s" ry="46"><animate attributeName="rx" dur="22s" repeatCount="indefinite" values="%s"/></ellipse>' % (vals.split(";")[0], vals)
    par = "".join("M%s %dH%s" % (n(80 - math.sqrt(R * R - d * d)), 80 + d, n(80 + math.sqrt(R * R - d * d))) for d in (-24, 0, 24))
    return (
        '<svg class="ins ins--globe" viewBox="0 0 160 160" aria-hidden="true">'
        '<circle class="l b" cx="80" cy="80" r="46"/>' + mer + '<path class="l dim" d="' + par + '"/>'
        '<path class="l b dashspin" d="M62 64Q84 50 101 72M101 72Q106 92 84 103"/>'
        '<circle class="l b pulse" cx="62" cy="64" r="4"/><circle class="node" cx="62" cy="64" r="2.5"/>'
        '<circle class="node" cx="101" cy="72" r="2.5"/><circle class="node" cx="84" cy="103" r="2.5"/>'
        '<g transform="rotate(-20 80 80)"><ellipse class="l dim" cx="80" cy="80" rx="70" ry="20"/>'
        '<circle class="node" r="2.3"><animateMotion dur="9s" repeatCount="indefinite" path="M10 80a70 20 0 1 0 140 0a70 20 0 1 0 -140 0"/></circle></g>'
        '</svg>'
    )


def ins_rings():
    return (
        '<svg class="ins ins--rings" viewBox="0 0 160 160" aria-hidden="true">'
        '<path class="f3" d="M80 64.3A32 32 0 0 1 80 119.7A32 32 0 0 1 80 64.3Z"/>'
        '<circle class="l b" cx="64" cy="92" r="32"/><circle class="l b" cx="96" cy="92" r="32"/>'
        '<circle class="l dashspin" cx="80" cy="62" r="32"/>'
        '<circle class="l b pulse" cx="80" cy="92" r="4"/><circle class="node" cx="80" cy="92" r="2.6"/>'
        '</svg>'
    )


def ins_chat():
    return (
        '<svg class="ins ins--chat" viewBox="0 0 160 160" aria-hidden="true">'
        '<path class="l b f" d="M36 40h66a12 12 0 0 1 12 12v30a12 12 0 0 1-12 12H66l-16 14V94H36a12 12 0 0 1-12-12V52a12 12 0 0 1 12-12Z"/>'
        '<circle class="node typing" style="--i:0" cx="52" cy="67" r="3.2"/><circle class="node typing" style="--i:1" cx="69" cy="67" r="3.2"/><circle class="node typing" style="--i:2" cx="86" cy="67" r="3.2"/>'
        '<path class="l f2" d="M94 86h32a10 10 0 0 1 10 10v18a10 10 0 0 1-10 10h-4v11l-13-11H94a10 10 0 0 1-10-10V96a10 10 0 0 1 10-10Z"/>'
        '<path class="l b write" style="--i:0" d="M95 101h30"/><path class="l b write" style="--i:1" d="M95 111h20"/>'
        '</svg>'
    )


def orbits(tilt=-22):
    rings = [(380, 150, 96, 0, False), (296, 117, 68, 21, True), (212, 84, 46, 9, False), (128, 51, 30, 17, True)]
    body = ""
    for rx, ry, dur, begin, dash in rings:
        body += '<ellipse%s cx="400" cy="400" rx="%d" ry="%d"/>' % (' class="dash"' if dash else "", rx, ry)
        body += ('<circle class="dot" r="3"><animateMotion dur="%ds" begin="-%ds" repeatCount="indefinite" '
                 'path="M%d 400a%d %d 0 1 1 %d 0a%d %d 0 1 1 -%d 0"/></circle>') % (dur, begin, 400 - rx, rx, ry, 2 * rx, rx, ry, 2 * rx)
    return ('<svg class="orbits" viewBox="0 0 800 800" aria-hidden="true"><g transform="rotate(%d 400 400)">' % tilt
            + body + '<circle class="core" cx="400" cy="400" r="5"/></g></svg>')


def _smooth(pts):
    """Catmull-Rom spline through pts, as cubic Bezier path data."""
    d = "M%s %s" % (n(pts[0][0]), n(pts[0][1]))
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[min(i + 2, len(pts) - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += "C%s %s %s %s %s %s" % tuple(n(v) for v in (c1 + c2 + p2))
    return d


def hero_trails():
    """Light trails in the hero artwork's own pixel space (1983 x 793), measured from the image."""
    upper = [(912, 745), (960, 680), (1000, 637), (1040, 601), (1080, 570), (1120, 542), (1160, 520), (1200, 500), (1240, 484),
             (1280, 471), (1320, 461), (1360, 453), (1400, 448), (1440, 445), (1480, 445), (1520, 447), (1566, 452)]
    lower = [(1140, 655), (1160, 634), (1200, 600), (1240, 570), (1280, 544), (1320, 522), (1360, 502), (1400, 486), (1440, 473),
             (1480, 463), (1520, 456), (1566, 452)]
    return (
        '<svg viewBox="0 0 1983 793" aria-hidden="true"><defs><radialGradient id="halo"><stop offset="0" stop-color="#fff" stop-opacity=".95"/>'
        '<stop offset=".18" stop-color="#cfe2ff" stop-opacity=".55"/><stop offset="1" stop-color="#7fb0ff" stop-opacity="0"/></radialGradient></defs>'
        '<path class="comet" pathLength="1" style="--delay:1.1s" d="' + _smooth(upper) + '"/>'
        '<path class="comet" pathLength="1" style="--delay:1.5s" d="' + _smooth(lower) + '"/>'
        '<circle class="star-halo" cx="1566" cy="452" r="52" fill="url(#halo)"/>'
        '<path class="star-flare" d="M1566 404V500M1518 452H1614"/></svg>'
    )


# --------------------------------------------------------------------------- content (verbatim from the live site)
IMAGES = {
    "hero-horizon": (1983, 793, 1200),
    "group-strategy-maze": (1600, 800, 800),
    "group-studio-wave": (1600, 800, 800),
    "art-market-entry": (1600, 900, 800),
    "art-web3-strategy": (1600, 900, 800),
    "art-applied-ai": (1600, 900, 800),
    "blog-what-is-web3": (1600, 900, 800),
    "blog-what-is-ai": (1600, 900, 800),
    "blog-how-to-write-a-prompt": (1600, 900, 800),
}

SERVICES = [
    {
        "route": "services/business-model", "anchor": "strategy", "interest": "market-entry",
        "line": "XbitStrategy", "name": "Market Entry", "sub": "Local markets and partners",
        "title": "Market Entry | XbitStrategy",
        "lead": "We help businesses explore new markets, understand local demand and find partners that complement what they do.",
        "body": "For a company entering Singapore or Southeast Asia, a local distributor may matter most. For a digital product, the right technology partner can be just as important. We help you understand who plays which role and where your interests align.",
        "art": "art-market-entry", "alt": "A balance compares a fixed fee with several smaller payments.",
        "question": "Which market are you exploring?",
        "home": "Explore new markets and find partners who understand your customers, your industry and the local landscape.",
        "home_link": "Explore market entry", "instrument": "compass",
    },
    {
        "route": "services/web3-onboarding", "anchor": "web3", "interest": "web3",
        "line": "XbitStrategy", "name": "Web3 Strategy", "sub": "Web3 essentials and practical uses",
        "title": "Web3 Strategy | XbitStrategy",
        "lead": "We help Web2 and traditional businesses understand blockchain, tokens and digital assets, and decide where Web3 fits.",
        "body": "Your team may be learning the basics or exploring a new customer experience. We bring an independent perspective to what people would actually use, how the idea could work and which partners might be relevant.",
        "art": "art-web3-strategy", "alt": "An open book beneath three linked blocks represents Web3 strategy.",
        "question": "What would you like to understand?",
        "note": "Our Web3 guidance is educational. We don’t provide financial, investment, legal or other regulated advice.",
        "home": "Get your team familiar with Web3 and explore where it could make a real difference to your customers.",
        "home_link": "Explore Web3", "instrument": "chain",
    },
    {
        "route": "services/ai-marketing", "anchor": "ai", "interest": "ai",
        "line": "XbitStudio", "name": "Applied AI", "sub": "Creative production and workflows",
        "title": "Applied AI | XbitStudio",
        "lead": "XbitStudio helps businesses use AI in creative production and day-to-day work.",
        "body": "A brand might want to tell its story across different markets. A team might want more time for conversations with customers. We bring creative direction and practical AI experience to both kinds of work.",
        "art": "art-applied-ai", "alt": "A clapperboard frames a conference stage.",
        "question": "What would you like to create?",
        "home": "Bring ideas to life with AI-assisted creative production and new ways to manage everyday work.",
        "home_link": "Explore applied AI", "instrument": "neural",
    },
]

POSTS = [
    {
        "slug": "what-is-web3", "title": "What is Web3?", "summary": "Could one membership pass work across independent venues?",
        "cover": "blog-what-is-web3", "alt": "A magnifying glass examines two event tickets.",
        "body": [
            "Web3 is a broad term for online services that use shared networks, often blockchains, to give people more control over digital assets.",
            "Imagine a music festival issuing a pass that fans keep in a digital wallet. A partner gallery could verify the pass and offer free entry without asking fans to create another account.",
            "The gallery still decides which passes it accepts. Before choosing the technology, ask which partners will recognise the pass and what happens if a fan loses access to their wallet.",
        ],
    },
    {
        "slug": "what-is-blockchain", "title": "What is a blockchain?", "summary": "A shipment is marked delivered. What does the record actually prove?",
        "cover": "art-web3-strategy", "alt": "An open book beneath three linked blocks represents Web3 strategy.",
        "body": [
            "A blockchain is a shared digital ledger. Computers on a network check new entries against agreed rules, then group them into linked blocks. Those links make changes to earlier records easy to detect.",
            "A supplier and a retailer could use that history to check when a courier logged a delivery. If the courier scanned the wrong parcel, the ledger would preserve the mistake.",
            "To settle a dispute about what arrived, the retailer would still need evidence from the receiving dock. Which parts of your business depend on the record, and which depend on the person making the entry?",
        ],
    },
    {
        "slug": "what-is-ai", "title": "What is AI?", "summary": "Forecasting tomorrow’s sales and writing a menu involve two different uses of AI.",
        "cover": "blog-what-is-ai", "alt": "Three colleagues review a workflow together.",
        "body": [
            "Artificial intelligence covers systems that use inputs to make predictions, generate content or recommend actions.",
            "A café might use past sales and weather forecasts to estimate how many pastries to bake. A generative AI tool could then draft the day’s menu from the baker’s notes.",
            "Each task calls for a different check. Compare the forecast with actual sales and leftovers. For the menu, ask the baker to verify every ingredient before the sign goes up.",
        ],
    },
    {
        "slug": "how-to-write-a-prompt", "title": "How to write a useful prompt", "summary": "Start with the decision your reader needs to make.",
        "cover": "blog-how-to-write-a-prompt", "alt": "A message and calendar represent a request for event support.",
        "body": [
            "A prompt is the instruction you give an AI tool. “Summarise these notes” leaves it to guess what matters. Try this after a trade show.",
            "“Using only these notes, write a 90-word email to my co-founder. Explain whether a second meeting is worth our time. Flag any missing facts and suggest one question to ask next.”",
            "The prompt names the reader, the decision and the evidence. Check the draft against your notes. If it turns a tentative idea into a promise, ask it to separate confirmed plans from possibilities.",
        ],
    },
]

NAV = [("Strategy", "about-us", "strategy"), ("Services", "services", "services"), ("Group", "group", "group"), ("Blog", "blog", "blog")]
FOOTER = [
    ("Company", [("Home", ""), ("XbitStrategy", "about-us"), ("XbitGroup", "group")]),
    ("Services", [(s["name"], s["route"]) for s in SERVICES]),
    ("Learn", [("Blog", "blog"), ("Web3 basics", "blog/what-is-web3"), ("AI basics", "blog/what-is-ai")]),
    ("Connect", [("Contact", "contact"), ("Privacy", "privacy")]),
]


# --------------------------------------------------------------------------- rendering context
class Ctx:
    """Knows how to write links and asset paths for the page being rendered."""

    def __init__(self, mode, route=""):
        self.mode, self.route = mode, route
        depth = (route.count("/") + 1) if route and route != "404" else 0
        self.up = "../" * depth

    def href(self, route, query=""):
        q = ("?" + query) if query else ""
        if self.mode == "single":
            return "#/" + route + q
        if self.route == "404":
            return "/" + (route + "/" if route else "") + q
        return (self.up + (route + "/" if route else "") or "./") + q

    def asset(self, path):
        return ("/" if self.route == "404" else self.up) + "assets/" + path

    def img(self, name, alt="", sizes="100vw", eager=False):
        w, h, small = IMAGES[name]
        common = ' alt="%s" width="%d" height="%d" decoding="async"' % (E(alt), w, h)
        if self.mode == "single":
            return '<img data-a="%s"%s src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">' % (name, common)
        base = self.asset("img/" + name)
        load = ' fetchpriority="high"' if eager else ' loading="lazy"'
        return '<img src="%s.webp" srcset="%s-%d.webp %dw, %s.webp %dw" sizes="%s"%s%s>' % (base, base, small, small, base, w, sizes, common, load)


def btn(c, label, route, cls="", query=""):
    return '<a class="btn%s" href="%s">%s%s</a>' % ((" " + cls) if cls else "", c.href(route, query), E(label), BTN_ICO)


def link(c, label, route, back=False):
    if back:
        return '<a class="link link--back" href="%s">%s%s</a>' % (c.href(route), ARROW_BACK, E(label))
    return '<a class="link" href="%s">%s%s</a>' % (c.href(route), E(label), ARROW)


def fake_link(label):
    return '<span class="link">%s%s</span>' % (E(label), ARROW)


def lines(*parts):
    return " ".join('<span class="ln"><span>%s</span></span>' % p for p in parts)


def sky(density="0.8", extra="", cls=""):
    return '<div class="sky%s"><canvas class="stars" data-density="%s"></canvas>%s</div>' % ((" " + cls) if cls else "", density, extra)


def cta(c, title, lead="", actions="", xl=False):
    return (
        '<section class="cta">' + sky("0.9") + '<div class="horizon"></div><div class="horizon-glint"></div>'
        '<div class="wrap"><h2 class="%s" data-lines>%s</h2>' % ("t-xl" if xl else "t-2", title)
        + ('<p class="lead" data-reveal style="--d:.15s">%s</p>' % E(lead) if lead else "")
        + '<div class="actions" data-reveal style="--d:.28s">' + actions + '</div></div></section>'
    )


# --------------------------------------------------------------------------- pages
def page_home(c):
    cards = ""
    for i, s in enumerate(SERVICES):
        tile = {"compass": ins_compass, "chain": ins_chain, "neural": ins_neural}[s["instrument"]]()
        cards += (
            '<a class="practice" href="%s"%s data-reveal style="--d:%ss">' % (c.href(s["route"]), " data-compass" if s["instrument"] == "compass" else "", n(i * .12))
            + '<div class="instrument">' + tile + '<span class="tag">0%d</span></div>' % (i + 1)
            + '<div class="practice-body"><p class="label">%s</p><h3 class="t-3">%s</h3><p>%s</p>' % (E(s["line"]), E(s["name"]), E(s["home"]))
            + '<div class="practice-more">' + fake_link(s["home_link"]) + '<span class="round">' + ARROW + '</span></div></div></a>'
        )
    return (
        '<section class="hero" id="top">'
        '<div class="hero-sky"><div class="hero-art" data-parallax>' + c.img("hero-horizon", "", "(max-width: 900px) 240vw, 140vw", eager=True) + hero_trails() + '</div></div>'
        '<canvas class="stars" data-density="1"></canvas><div class="hero-shade"></div>'
        '<div class="wrap hero-content">'
        '<p class="eyebrow" data-reveal><span>XbitStrategy</span><span class="sep">/</span><span class="beacon" aria-hidden="true"></span><span class="caps">SINGAPORE</span></p>'
        '<h1 class="t-hero" data-lines>' + lines("Where does", "Web3 <em>fit?</em>") + '</h1>'
        '<p class="lead" data-reveal style="--d:.4s">XbitStrategy helps Web2 and traditional businesses understand Web3, explore new markets and find the right partners.</p>'
        '<div class="actions" data-reveal style="--d:.55s">' + btn(c, "Discuss your project", "contact") + link(c, "Meet XbitStrategy", "about-us") + '</div>'
        '</div>'
        '<div class="hero-foot" aria-hidden="true"><div class="wrap"><span class="scroll-cue"><i></i>SCROLL</span><span class="coord">1°17′N 103°50′E</span></div></div>'
        '</section>'

        '<section class="section paper"><div class="wrap">'
        '<div class="section-head"><h2 class="t-2" data-lines>' + lines("What we do") + '</h2></div>'
        '<div class="practices">' + cards + '</div></div></section>'

        '<section class="section mist"><div class="wrap duo">'
        '<div class="duo-copy"><h2 class="t-2" data-lines>' + lines("Meet XbitGroup") + '</h2>'
        '<p class="lead" data-reveal style="--d:.12s">Planning a launch? XbitStrategy can help you choose a market and position your offer. XbitStudio can bring that story to your audience.</p>'
        '<div data-reveal style="--d:.22s">' + link(c, "Explore XbitGroup", "group") + '</div></div>'
        '<article class="note spot" data-reveal style="--d:.15s">'
        '<div class="gyro" aria-hidden="true"><i></i><i></i><i></i><b></b></div>'
        '<p class="label label--caps">FROM THE BLOG</p><h3 class="t-2">What is Web3?</h3><hr class="rule">'
        '<p>Could a festival pass also open the door to an independent gallery? A short guide to digital ownership.</p>'
        '<a class="link stretched" href="%s">Read the blog%s</a>' % (c.href("blog"), ARROW) +
        '</article></div></section>'

        + cta(c, lines("Let’s <em>talk.</em>"), "A first question about Web3 is a good place to start.", btn(c, "Discuss your project", "contact"), xl=True)
    )


def page_about(c):
    chapters = [
        (ins_scale(), "Understanding Web3", "We help business leaders and their teams understand blockchain, digital assets and token ecosystems. Together we consider where these ideas could serve your customers and where your existing tools already work well.", ""),
        (ins_globe(), "Markets and partnerships", "Entering a new market can mean getting to know a new network of people. We help you understand local customers, explore routes to market and weigh the role of commercial and technology partners.", ""),
        (ins_rings(), "Part of XbitGroup", "XbitStrategy focuses on business decisions. When an idea calls for a campaign, a film or an AI-assisted workflow, XbitStudio can help bring it to life.", link(c, "Explore XbitGroup", "group")),
    ]
    rows = ""
    for i, (svg, title, body, extra) in enumerate(chapters):
        rows += (
            '<article class="chapter" data-reveal><div class="instrument instrument--sm">' + svg + '</div>'
            '<h2><span class="label"><span class="idx">0%d</span></span>%s</h2>' % (i + 1, E(title))
            + '<div class="chapter-copy"><p>%s</p>%s</div></article>' % (E(body), extra)
        )
    return (
        '<section class="page-hero page-hero--art" id="top">' + sky("0.7")
        + '<figure class="hero-figure" data-parallax>' + c.img("group-strategy-maze", "", "(max-width: 900px) 100vw, 64vw", eager=True) + '</figure>'
        '<div class="wrap"><h1 class="t-page" data-lines>' + lines("XbitStrategy") + '</h1>'
        '<p class="lead" data-reveal style="--d:.3s">XbitStrategy is an independent consultancy for Web2 and traditional businesses exploring Web3. We draw on hands-on experience in crypto to explain the technology in plain English.</p>'
        '</div></section>'
        '<section class="section paper"><div class="wrap chapters">' + rows + '</div></section>'
        + cta(c, lines("Curious about Web3?"), "Start with the question your team is asking. You can explore the possibilities at your own pace.", btn(c, "Discuss your project", "contact"))
    )


def page_services(c):
    rows = ""
    for i, s in enumerate(SERVICES):
        rows += (
            '<section class="svc spot" id="%s" data-reveal>' % s["anchor"]
            + '<div class="svc-media">' + c.img(s["art"], "", "(max-width: 900px) 100vw, 60vw") + '</div>'
            '<div class="svc-body"><div class="svc-top"><p class="label"><span class="idx">0%d</span>%s</p><h2 class="t-2">%s</h2></div>' % (i + 1, E(s["line"]), E(s["name"]))
            + '<div><a class="svc-go stretched" href="%s"><span class="round">%s</span><h3>%s</h3></a>' % (c.href(s["route"]), ARROW, E(s["sub"]))
            + ('<p class="fineprint">%s</p>' % E(s["note"]) if s.get("note") else "")
            + '</div></div></section>'
        )
    return (
        '<section class="page-hero" id="top">' + sky("0.7", orbits())
        + '<div class="wrap"><h1 class="t-page" data-lines>' + lines("Services") + '</h1>'
        '<p class="lead" data-reveal style="--d:.3s">XbitStrategy helps you explore Web3, enter new markets and understand the partner landscape. XbitStudio brings applied AI to creative and everyday work.</p>'
        '</div></section>'
        '<section class="section paper"><div class="wrap svc-list">' + rows + '</div></section>'
        + cta(c, lines("Starting a project"), "You can start with a question, even if you’re still deciding whether Web3 or AI fits your business.", btn(c, "Discuss your project", "contact"))
    )


def page_service(c, s):
    return (
        '<div class="scene">' + sky("0.55", cls="sky--scene")
        + '<section class="page-hero detail" id="top"><div class="wrap detail-grid">'
        '<div class="detail-copy"><div data-reveal>' + link(c, "All services", "services", back=True) + '</div>'
        '<p class="label" data-reveal style="--d:.08s">%s</p>' % E(s["line"])
        + '<h1 class="t-page" data-lines>' + lines(E(s["name"])) + '</h1>'
        '<p class="lead" data-reveal style="--d:.3s">%s</p></div>' % E(s["lead"])
        + '<figure class="art" data-tilt data-reveal style="--d:.2s">' + c.img(s["art"], s["alt"], "(max-width: 900px) 100vw, 50vw", eager=True) + '</figure>'
        '</div></section>'
        '<section class="perspective"><div class="wrap"><p data-scrub>%s</p></div></section></div>' % E(s["body"])
        + cta(c, lines(E(s["question"])), "", btn(c, "Discuss your project", "contact", query="interest=" + s["interest"]))
    )


def page_group(c):
    cards = [
        ("about-us", "group-strategy-maze", "A silver route leads through a circular maze to a single point.", "XbitStrategy", "Web3 and market entry",
         "We help Web2 and traditional businesses understand Web3, explore practical uses and find relevant partners.", "Meet XbitStrategy"),
        ("services/ai-marketing", "group-studio-wave", "Three frames capture a wave breaking in moonlight.", "XbitStudio", "Applied AI",
         "Create films and campaigns, or use AI to help your team handle recurring work.", "Explore XbitStudio"),
    ]
    out = ""
    for i, (route, image, alt, name, sub, body, more) in enumerate(cards):
        out += (
            '<a class="biz spot" href="%s" data-reveal style="--d:%ss">' % (c.href(route), n(i * .14))
            + '<div class="biz-media">' + c.img(image, alt, "(max-width: 900px) 100vw, 50vw", eager=True) + '</div>'
            '<div class="biz-body"><h2 class="t-2">%s</h2><h3>%s</h3><p>%s</p>' % (E(name), E(sub), E(body))
            + '<div class="biz-more">' + fake_link(more) + '<span class="round">' + ARROW + '</span></div></div></a>'
        )
    return (
        '<div class="scene">' + sky("0.55", cls="sky--scene")
        + '<section class="page-hero" id="top"><div class="wrap">'
        '<p class="label label--caps" data-reveal>OUR BUSINESSES</p>'
        '<h1 class="t-page" data-lines>' + lines("XbitGroup") + '</h1>'
        '<p class="lead" data-reveal style="--d:.3s">XbitGroup brings together independent Web3 and market strategy through XbitStrategy and applied AI through XbitStudio. You can work with either practice or both.</p>'
        '</div></section>'
        '<section class="group-body"><div class="wrap"><div class="biz-grid">' + out + '</div>'
        '<div class="soon" data-reveal><h3 class="t-3">XbitSoul</h3><p><i aria-hidden="true"></i>Coming soon</p></div>'
        '</div></section></div>'
        + cta(c, lines("From strategy to launch"),
              "A new market can call for a new story. XbitStrategy can help you decide who to reach and what to say. XbitStudio can turn that positioning into a launch film, local campaign content or a new way to follow up with customers.",
              btn(c, "Explore services", "services") + link(c, "Discuss your project", "contact"))
    )


def page_blog(c):
    cards = ""
    for i, p in enumerate(POSTS):
        cards += (
            '<a class="post" href="%s" data-reveal style="--d:%ss">' % (c.href("blog/" + p["slug"]), n(0 if i == 0 else (i - 1) * .1))
            + '<div class="post-cover">' + c.img(p["cover"], p["alt"], "(max-width: 640px) 100vw, (max-width: 900px) 50vw, 60vw" if i == 0 else "(max-width: 640px) 100vw, 33vw", eager=i == 0) + '</div>'
            '<div class="post-text"><h3 class="t-3">%s</h3><p>%s</p>%s</div></a>' % (E(p["title"]), E(p["summary"]), fake_link("Read article"))
        )
    return (
        '<section class="page-hero" id="top">' + sky("0.7", orbits(-14))
        + '<div class="wrap"><h1 class="t-page" data-lines>' + lines("Blog") + '</h1>'
        '<p class="lead" data-reveal style="--d:.3s">Short reads on Web3, blockchain and AI for people building a business.</p>'
        '</div></section>'
        '<section class="section paper"><div class="wrap posts">' + cards + '</div></section>'
    )


def page_post(c, p):
    return (
        '<article><header class="page-hero page-hero--article" id="top">' + sky("0.7")
        + '<div class="wrap wrap--narrow"><div data-reveal>' + link(c, "All articles", "blog", back=True) + '</div>'
        '<h1 class="t-article" data-lines>' + lines(E(p["title"])) + '</h1>'
        '<p class="lead" data-reveal style="--d:.3s">%s</p></div></header>' % E(p["summary"])
        + '<div class="paper article-body"><div class="wrap wrap--narrow">'
        '<figure class="article-cover" data-reveal style="--d:.25s">' + c.img(p["cover"], p["alt"], "(max-width: 800px) 100vw, 720px", eager=True) + '</figure>'
        '<div class="prose">' + "".join("<p>%s</p>" % E(t) for t in p["body"]) + '</div>'
        '<div class="article-foot">' + link(c, "More articles", "blog") + link(c, "Discuss your project", "contact") + '</div>'
        '</div></div></article>'
    )


def page_contact(c):
    def chips(name, options, checked=None, icons=False):
        out = ""
        for o in options:
            out += ('<label class="chip%s"><input type="radio" name="%s" value="%s"%s%s><span>%s%s</span></label>'
                    % ("" if icons else " chip--plain", name, E(o), " required" if icons else "", " checked" if o == checked else "", CHIP_ICONS[o] if icons else "", E(o)))
        return out

    form = (
        '<form class="enquiry" method="post" novalidate%s%s data-reveal style="--d:.2s">' % (
            (' action="%s" data-endpoint="%s"' % (E(FORM_ENDPOINT), E(FORM_ENDPOINT))) if FORM_ENDPOINT else "",
            ' data-preview="1"' if c.mode == "single" else "")
        + '<p class="note-req">Fields marked * are required.</p>'
        '<div class="field-row">'
        '<div class="field"><label for="f-name">Name *</label><input class="input" id="f-name" name="name" type="text" placeholder="Your name" autocomplete="name" required><p class="error">Enter your name.</p></div>'
        '<div class="field"><label for="f-email">Work email *</label><input class="input" id="f-email" name="email" type="email" placeholder="you@company.com" autocomplete="email" required><p class="error">Enter a valid email address.</p></div>'
        '</div>'
        '<div class="field"><label for="f-company">Company or website (optional)</label><input class="input" id="f-company" name="company" type="text" placeholder="Company name or website" autocomplete="organization"></div>'
        '<div class="field" role="radiogroup" aria-labelledby="l-interest"><p class="field-label" id="l-interest">What do you need help with? *</p>'
        '<div class="chips">' + chips("interest", ["Market Entry", "Web3 Strategy", "XbitStudio · Applied AI", "Not sure yet"], icons=True) + '</div><p class="error">Select an area.</p></div>'
        '<div class="field"><label for="f-goal">What would you like to discuss? *</label><textarea class="input" id="f-goal" name="goal" placeholder="A few words about your idea or question" required></textarea><p class="error">Add a few words about your idea or question.</p></div>'
        '<div class="field" role="radiogroup" aria-labelledby="l-timing"><p class="field-label" id="l-timing">Timing (optional)</p>'
        '<div class="chips">' + chips("timing", ["Not sure yet", "Within a month", "In 1–3 months", "Later"], checked="Not sure yet") + '</div></div>'
        '<div class="form-notes"><p>Please leave out confidential information and customer data.</p>'
        '<p>We’ll use these details to assess your enquiry and respond. <a href="%s">Read our Privacy Notice.</a></p></div>' % c.href("privacy")
        + '<input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">'
        '<div class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'
        '<button class="btn btn--dark submit" type="submit" aria-disabled="true"><span class="submit-label">Complete required fields</span>' + BTN_ICO + '</button>'
        '<p class="form-status" role="status" aria-live="polite"></p>'
        '</form>'
    )
    return (
        '<div class="scene">' + sky("0.6", cls="sky--scene")
        + '<section class="page-hero contact" id="top"><div class="wrap contact-grid">'
        '<div class="contact-copy"><h1 class="t-page" data-lines>' + lines("Discuss", "your project") + '</h1>'
        '<p class="lead" data-reveal style="--d:.3s">Tell us a little about your idea. Choose “Not sure yet” if you’re still exploring.</p>'
        '<div class="next" data-reveal style="--d:.4s"><div class="instrument instrument--sm">' + ins_chat() + '</div>'
        '<h2>What happens next</h2><p data-next>We’ll read your message and get in touch to explore how XbitStrategy or XbitStudio could help.</p></div>'
        '</div>' + form + '</div></section></div>'
    )


def page_privacy(c):
    blocks = [
        ("Project enquiries", "When you contact XbitStrategy or XbitStudio, we use the name, email address and project details you share to review your request, reply and discuss next steps."),
        ("What to share", "A short description of your project is enough. Please leave out passwords, private documents and customer records. Use fictional examples to describe a workflow."),
        ("Your questions", "To ask how we use your information, request a correction or stop follow-up emails, select “Not sure yet” on the contact form and describe your request."),
    ]
    return (
        '<section class="page-hero" id="top">' + sky("0.7")
        + '<div class="wrap wrap--narrow"><h1 class="t-article" data-lines>' + lines("Privacy Notice") + '</h1></div></section>'
        '<section class="paper plain-body"><div class="wrap wrap--narrow"><div class="prose prose--plain">'
        + "".join('<h2 data-reveal>%s</h2><p data-reveal>%s</p>' % (E(h), E(p)) for h, p in blocks)
        + '</div><div class="article-foot" data-reveal>' + btn(c, "Contact XbitGroup", "contact", "btn--dark") + '</div></div></section>'
    )


def page_404(c):
    return (
        '<section class="page-hero" id="top" style="min-height:78vh">' + sky("0.9", orbits())
        + '<div class="wrap"><p class="label">404</p><h1 class="t-page" data-lines>' + lines("Page not found") + '</h1>'
        '<p class="lead" data-reveal style="--d:.3s">The page you’re looking for isn’t here.</p>'
        '<div class="actions" data-reveal style="--d:.4s">' + btn(c, "Home", "") + link(c, "Discuss your project", "contact") + '</div></div></section>'
    )


def pages():
    """Every page: route, body data-page, active nav key, kind, <title>, description, renderer."""
    out = [
        ("", "home", "", "", "XbitStrategy | Web3 for Web2 and Traditional Businesses",
         "XbitStrategy helps Web2 and traditional businesses understand Web3, explore new markets and find the right partners.", page_home),
        ("about-us", "about", "strategy", "", "About XbitStrategy | Independent Web3 Consulting",
         "Get to know XbitStrategy and how we help Web2 and traditional businesses understand blockchain, digital assets and new opportunities.", page_about),
        ("services", "services", "services", "", "Services | XbitStrategy & XbitStudio",
         "Explore Web3 fundamentals, business applications and market partnerships with XbitStrategy, or discover applied AI with XbitStudio.", page_services),
    ]
    for s in SERVICES:
        out.append((s["route"], "service", "services", "", s["title"], s["lead"], lambda c, s=s: page_service(c, s)))
    out += [
        ("group", "group", "group", "", "XbitGroup | XbitStrategy & XbitStudio",
         "Meet the two practices behind XbitGroup. Explore Web3 and market entry with XbitStrategy, and creative work and applied AI with XbitStudio.", page_group),
        ("blog", "blog", "blog", "", "Blog | XbitStrategy", "Learn the basics of Web3, blockchain and AI through short articles for business teams.", page_blog),
    ]
    for p in POSTS:
        out.append(("blog/" + p["slug"], "post", "blog", "article", p["title"] + " | XbitStrategy", p["summary"], lambda c, p=p: page_post(c, p)))
    out += [
        ("contact", "contact", "", "", "Discuss your project | XbitGroup",
         "Start a conversation with XbitStrategy or XbitStudio about a new market, a digital product or an idea for applied AI.", page_contact),
        ("privacy", "privacy", "", "", "Privacy Notice | XbitGroup", "How XbitGroup handles information shared through our enquiry form.", page_privacy),
    ]
    return out


# --------------------------------------------------------------------------- shell
def header(c, navkey):
    items = ""
    for label, route, key in NAV:
        items += '<a href="%s" data-nav="%s"%s>%s</a>' % (c.href(route), key, ' aria-current="page"' if key == navkey else "", label)
    return (
        '<header class="site-header"><div class="nav-shell">'
        '<a class="brand" href="%s" aria-label="XbitStrategy home"><span class="logo"></span></a>' % c.href("")
        + '<nav class="nav-links" aria-label="Site navigation"><span class="nav-pill" aria-hidden="true"></span>' + items + '</nav>'
        + btn(c, "Discuss your project", "contact", "btn--sm nav-cta on-default") + btn(c, "View services", "services", "btn--sm nav-cta on-contact")
        + '<a class="nav-contact on-default" href="%s">Contact</a><a class="nav-contact on-contact" href="%s">Services</a>' % (c.href("contact"), c.href("services"))
        + '<button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu"><i aria-hidden="true"></i>Menu</button>'
        '</div></header>'
        '<div class="menu" id="menu"><nav class="menu-list" aria-label="Menu">'
        + "".join('<a href="%s" style="--i:%d"><small>0%d</small>%s</a>' % (c.href(route), i, i + 1, label) for i, (label, route, _) in enumerate(NAV))
        + '</nav>' + btn(c, "Discuss your project", "contact", "on-default") + btn(c, "View services", "services", "on-contact") + '</div>'
    )


def footer(c):
    cols = ""
    for title, items in FOOTER:
        cols += '<nav aria-label="%s"><h3>%s</h3><ul>%s</ul></nav>' % (
            title, title, "".join('<li><a href="%s">%s</a></li>' % (c.href(route), E(label)) for label, route in items))
    return (
        '<footer class="site-footer"><div class="wrap"><div class="footer-grid">'
        '<div class="footer-brand"><a href="%s" aria-label="XbitStrategy home"><span class="logo"></span></a></div>' % c.href("")
        + cols + '</div><div class="footer-base"><p>© XbitGroup</p>'
        '<p class="clock" aria-label="Local time in Singapore"><i aria-hidden="true"></i><span>SINGAPORE</span><time data-clock></time></p></div></div>'
        '<div class="wordmark" aria-hidden="true"></div></footer>'
    )


BOOT = ("<script>document.documentElement.classList.add('js');"
        "setTimeout(function(){if(!window.__xbit)document.documentElement.classList.remove('js')},4000)</script>")


def head(title, desc, canonical, css, extra=""):
    og = SITE_URL + "/assets/img/og.jpg"
    return (
        '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        '<title>%s</title><meta name="description" content="%s">' % (E(title), E(desc))
        + ('<link rel="canonical" href="%s">' % canonical if canonical else "")
        + '<meta name="theme-color" content="#02050d"><meta name="color-scheme" content="dark light">'
        '<meta property="og:type" content="website"><meta property="og:site_name" content="XbitStrategy">'
        '<meta property="og:title" content="%s"><meta property="og:description" content="%s">' % (E(title), E(desc))
        + ('<meta property="og:url" content="%s">' % canonical if canonical else "")
        + '<meta property="og:image" content="%s"><meta name="twitter:card" content="summary_large_image">' % og
        + extra + css + BOOT
    )


def font_css(url):
    faces = [("Newsreader", "normal", "300 600", "newsreader-latin"), ("Newsreader", "italic", "300 600", "newsreader-italic-latin"),
             ("DM Sans", "normal", "300 700", "dm-sans-latin"), ("DM Mono", "normal", "400", "dm-mono-400-latin"), ("DM Mono", "normal", "500", "dm-mono-500-latin")]
    return "".join('@font-face{font-family:"%s";font-style:%s;font-weight:%s;font-display:swap;src:url(%s) format("woff2")}' % (fam, style, weight, url("fonts/" + f + ".woff2"))
                   for fam, style, weight, f in faces) + ":root{--logo:url(%s)}" % url("img/logo.svg")


def data_uri(path):
    mime = {".woff2": "font/woff2", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg"}[path.suffix]
    return "data:%s;base64,%s" % (mime, base64.b64encode(path.read_bytes()).decode())


# --------------------------------------------------------------------------- build
def build_pages():
    if DIST.exists():
        shutil.rmtree(DIST)
    assets = DIST / "assets"
    shutil.copytree(SRC / "fonts", assets / "fonts")
    shutil.copytree(SRC / "img", assets / "img")
    css = (SRC / "styles.css").read_text().replace("/*@fonts@*/", font_css(lambda p: p))
    js = (SRC / "app.js").read_text().replace("'use strict';", "'use strict';\n  window.__xbit = 1;", 1)
    (assets / "site.css").write_text(css)
    (assets / "app.js").write_text(js)
    v = hashlib.sha1((css + js).encode()).hexdigest()[:8]

    todo = pages() + [("404", "404", "", "", "Page not found | XbitStrategy", "The page you’re looking for isn’t here.", page_404)]
    for route, key, navkey, kind, title, desc, render in todo:
        c = Ctx("pages", route)
        extra = (
            '<link rel="icon" href="%s" type="image/svg+xml"><link rel="apple-touch-icon" href="%s">' % (c.asset("img/favicon.svg"), c.asset("img/apple-touch-icon.png"))
            + '<link rel="preload" as="font" type="font/woff2" crossorigin href="%s">' % c.asset("fonts/newsreader-latin.woff2")
            + '<link rel="preload" as="font" type="font/woff2" crossorigin href="%s">' % c.asset("fonts/dm-sans-latin.woff2")
            + ('<meta name="robots" content="noindex">' if route == "404" else "")
        )
        canonical = "" if route == "404" else SITE_URL + "/" + route
        doc = (
            '<!doctype html><html lang="en" data-mode="pages"><head>'
            + head(title, desc, canonical, '<link rel="stylesheet" href="%s?v=%s"><script defer src="%s?v=%s"></script>' % (c.asset("site.css"), v, c.asset("app.js"), v), extra)
            + '</head><body data-page="%s" data-kind="%s"><a class="skip" href="#main">Skip to content</a><div class="progress" aria-hidden="true"></div>' % (key, kind)
            + header(c, navkey) + '<main id="main">' + render(c) + '</main>' + footer(c) + '</body></html>\n'
        )
        target = DIST / "404.html" if route == "404" else DIST / route / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(doc)

    (DIST / "robots.txt").write_text("User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n" % SITE_URL)
    (DIST / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join("  <url><loc>%s/%s</loc></url>\n" % (SITE_URL, r) for r, *_ in pages()) + "</urlset>\n")
    return len(todo)


def build_single():
    c = Ctx("single")
    css = (SRC / "styles.css").read_text().replace("/*@fonts@*/", font_css(lambda p: data_uri(SRC / p)))
    js = (SRC / "app.js").read_text().replace("'use strict';", "'use strict';\n  window.__xbit = 1;", 1)
    images = {name: data_uri(SRC / "img" / (name + ".webp")) for name in IMAGES}
    mains = ""
    first = pages()[0]
    for route, key, navkey, kind, title, desc, render in pages():
        mains += '<main data-route="%s" data-page="%s" data-navkey="%s" data-kind="%s" data-title="%s"%s>%s</main>' % (
            route, key, navkey, kind, E(title), "" if route == "" else " hidden", render(c))
    doc = (
        '<!doctype html><html lang="en" data-mode="single"><head>'
        + head(first[4], first[5], "", "<style>" + css + "</style>", '<link rel="icon" href="%s">' % data_uri(SRC / "img" / "favicon.svg"))
        + '</head><body data-page="home" data-kind=""><a class="skip" href="#main">Skip to content</a><div class="progress" aria-hidden="true"></div>'
        + header(c, "") + '<div id="main">' + mains + '</div>' + footer(c)
        + "<script>window.__XBIT_ASSETS=" + json.dumps(images) + ";</script><script>" + js + "</script></body></html>\n"
    )
    PREVIEW.write_text(doc)
    return PREVIEW.stat().st_size


if __name__ == "__main__":
    count = build_pages()
    size = build_single()
    print("dist/: %d pages" % count)
    print("%s: %.1f MB" % (PREVIEW.name, size / 1e6))
