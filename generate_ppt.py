"""
TestDash — Hackathon 2027 Presentation Generator
Run: python generate_ppt.py
Output: TestDash_Presentation.pptx
"""

from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt
import copy

# ── COLORS ────────────────────────────────────────────────────────────────────
BG_DARK      = RGBColor(0x0F, 0x11, 0x17)   # main background
BG_CARD      = RGBColor(0x1E, 0x29, 0x3B)   # card/box background
BG_CARD2     = RGBColor(0x0D, 0x11, 0x17)   # lighter card

WHITE        = RGBColor(0xFF, 0xFF, 0xFF)
GRAY         = RGBColor(0x94, 0xA3, 0xB8)
GRAY_DIM     = RGBColor(0x47, 0x55, 0x69)
GRAY_DARK    = RGBColor(0x33, 0x41, 0x55)

BLUE         = RGBColor(0x3B, 0x82, 0xF6)
BLUE_LIGHT   = RGBColor(0x93, 0xC5, 0xFD)
PURPLE       = RGBColor(0xA8, 0x5C, 0xFF)
PURPLE_LIGHT = RGBColor(0xD8, 0xB4, 0xFE)
EMERALD      = RGBColor(0x10, 0xB9, 0x81)
EMERALD_LIGHT= RGBColor(0x6E, 0xE7, 0xB7)
AMBER        = RGBColor(0xF5, 0x9E, 0x0B)
AMBER_LIGHT  = RGBColor(0xFD, 0xE6, 0x8A)
RED          = RGBColor(0xEF, 0x44, 0x44)
RED_LIGHT    = RGBColor(0xFC, 0xA5, 0xA5)
ORANGE       = RGBColor(0xFB, 0x92, 0x3C)
CYAN         = RGBColor(0x22, 0xD3, 0xEE)

# ── SLIDE SIZE (16:9) ─────────────────────────────────────────────────────────
SLIDE_W = Inches(13.33)
SLIDE_H = Inches(7.5)

prs = Presentation()
prs.slide_width  = SLIDE_W
prs.slide_height = SLIDE_H

BLANK = prs.slide_layouts[6]  # completely blank

# ── HELPERS ───────────────────────────────────────────────────────────────────
def add_slide():
    s = prs.slides.add_slide(BLANK)
    fill = s.background.fill
    fill.solid()
    fill.fore_color.rgb = BG_DARK
    return s

def box(slide, x, y, w, h, color=BG_CARD, radius=False):
    shape = slide.shapes.add_shape(
        1,  # MSO_SHAPE_TYPE.RECTANGLE
        Inches(x), Inches(y), Inches(w), Inches(h)
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.color.rgb = GRAY_DARK
    shape.line.width = Pt(0.5)
    return shape

def txt(slide, text, x, y, w, h,
        size=18, bold=False, color=WHITE,
        align=PP_ALIGN.LEFT, wrap=True):
    tb = slide.shapes.add_textbox(
        Inches(x), Inches(y), Inches(w), Inches(h)
    )
    tf = tb.text_frame
    tf.word_wrap = wrap
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    return tb

def accent_bar(slide, x, y, w, h, color):
    shape = slide.shapes.add_shape(1,
        Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()
    return shape

def slide_header(slide, title, subtitle=None, accent_color=BLUE):
    # Top accent bar
    accent_bar(slide, 0, 0, 13.33, 0.08, accent_color)
    # Title
    txt(slide, title, 0.5, 0.15, 12.3, 0.7,
        size=36, bold=True, color=WHITE, align=PP_ALIGN.LEFT)
    # Subtitle line
    if subtitle:
        txt(slide, subtitle, 0.5, 0.82, 12.3, 0.35,
            size=15, color=GRAY, align=PP_ALIGN.LEFT)
    # Bottom bar
    accent_bar(slide, 0, 7.4, 13.33, 0.1, BG_CARD)
    txt(slide, "TestDash · Hackathon 2027", 0.5, 7.4, 6, 0.4,
        size=10, color=GRAY_DIM, align=PP_ALIGN.LEFT)

def bullet_box(slide, items, x, y, w, h, title=None,
               title_color=BLUE_LIGHT, bg=BG_CARD,
               bullet="▸", item_size=14):
    box(slide, x, y, w, h, color=bg)
    ty = y + 0.12
    if title:
        txt(slide, title, x+0.15, ty, w-0.3, 0.35,
            size=12, bold=True, color=title_color)
        ty += 0.35
    for item in items:
        txt(slide, f"{bullet}  {item}", x+0.15, ty, w-0.3, 0.32,
            size=item_size, color=GRAY)
        ty += 0.32

def metric_card(slide, label, value, x, y, w=2.1, h=1.1,
                val_color=EMERALD, bg=BG_CARD):
    box(slide, x, y, w, h, color=bg)
    txt(slide, value, x+0.1, y+0.08, w-0.2, 0.6,
        size=28, bold=True, color=val_color, align=PP_ALIGN.CENTER)
    txt(slide, label, x+0.1, y+0.68, w-0.2, 0.35,
        size=11, color=GRAY, align=PP_ALIGN.CENTER)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 1 — TITLE
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
accent_bar(s, 0, 0, 13.33, 0.1, BLUE)
accent_bar(s, 0, 7.4,  13.33, 0.1, BLUE)

# Large glow box center
box(s, 1.5, 1.5, 10.3, 4.5, color=RGBColor(0x0D, 0x1A, 0x2E))

txt(s, "TestDash", 1.5, 1.7, 10.3, 1.4,
    size=72, bold=True, color=BLUE, align=PP_ALIGN.CENTER)

txt(s, "AI-Powered Testing Platform for Modern Software Systems",
    1.5, 3.1, 10.3, 0.8,
    size=22, bold=False, color=WHITE, align=PP_ALIGN.CENTER)

txt(s, "AI Testing  ·  Cloud Chaos Engineering  ·  API Testing  ·  Resilience Demo",
    1.5, 3.9, 10.3, 0.5,
    size=14, color=GRAY, align=PP_ALIGN.CENTER)

# Feature pills row
for i, (label, color) in enumerate([
    ("🤖 AI Testing", PURPLE),
    ("☁ Cloud Chaos", BLUE),
    ("📋 API Testing", EMERALD),
    ("⚡ Resilience", ORANGE),
]):
    bx = box(s, 2.1 + i*2.3, 4.6, 2.1, 0.55, color=BG_CARD2)
    txt(s, label, 2.1 + i*2.3, 4.65, 2.1, 0.45,
        size=13, bold=True, color=color, align=PP_ALIGN.CENTER)

txt(s, "Hackathon 2027", 0.5, 6.9, 6, 0.4,
    size=12, color=GRAY_DIM, align=PP_ALIGN.LEFT)
txt(s, "Built on: React · FastAPI · scikit-learn · Docker",
    6.5, 6.9, 6.5, 0.4,
    size=12, color=GRAY_DIM, align=PP_ALIGN.RIGHT)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 2 — THE PROBLEM
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "The Problem", "Modern software is harder to trust than ever", RED)

problems = [
    ("🤖  AI Models", "No standard way to evaluate accuracy, fairness, robustness, \nor explainability from a single interface", PURPLE),
    ("☁  Cloud Systems", "Distributed services fail in unpredictable ways.\nMTTR can be 45+ seconds with no visibility into root cause", BLUE),
    ("📋  APIs", "Teams write test scripts by hand.\nSecurity holes (SQL injection, XSS) go undetected until production", EMERALD),
]

for i, (title, desc, color) in enumerate(problems):
    bx = box(s, 0.5, 1.35 + i*1.75, 12.3, 1.55, color=BG_CARD2)
    accent_bar(s, 0.5, 1.35 + i*1.75, 0.08, 1.55, color)
    txt(s, title, 0.8, 1.45 + i*1.75, 3.5, 0.45,
        size=16, bold=True, color=color)
    txt(s, desc, 0.8, 1.88 + i*1.75, 11.7, 0.75,
        size=13, color=GRAY)

txt(s, "Result: Slow releases. Hidden vulnerabilities. Blind spots in production.",
    0.5, 6.5, 12.3, 0.5,
    size=15, bold=True, color=RED_LIGHT, align=PP_ALIGN.CENTER)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 3 — OUR SOLUTION
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "Our Solution — TestDash", "One dashboard. Four testing superpowers.", BLUE)

features = [
    ("🤖", "AI Testing",     "Evaluate any ML model: accuracy · SHAP · fairness · adversarial · drift. Compare v1 vs v2 side-by-side.", PURPLE, PURPLE_LIGHT),
    ("☁",  "Cloud Chaos",    "Inject failures into microservices. Compare fragile (45s MTTR) vs resilient (3.2s MTTR) architectures.", BLUE, BLUE_LIGHT),
    ("📋", "API Testing",    "Paste an OpenAPI URL → get 75 auto-generated tests (positive, negative, edge, security). No code written.", EMERALD, EMERALD_LIGHT),
    ("⚡", "Resilience Demo","Animated topology showing how chaos affects real users. Circuit breakers. User impact. Before/After.", ORANGE, AMBER_LIGHT),
]

cols = [0.4, 3.6, 6.8, 10.0]
for i, (icon, title, desc, color, light) in enumerate(features):
    bx = box(s, cols[i], 1.3, 3.1, 5.5, color=BG_CARD2)
    accent_bar(s, cols[i], 1.3, 3.1, 0.07, color)
    txt(s, icon, cols[i], 1.45, 3.1, 0.8,
        size=32, align=PP_ALIGN.CENTER)
    txt(s, title, cols[i], 2.2, 3.1, 0.5,
        size=16, bold=True, color=light, align=PP_ALIGN.CENTER)
    txt(s, desc, cols[i]+0.15, 2.75, 2.8, 2.8,
        size=12, color=GRAY, align=PP_ALIGN.LEFT)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 4 — ARCHITECTURE
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "System Architecture", "Full-stack · Containerized · Loosely coupled", CYAN)

# User
box(s, 5.4, 1.2, 2.5, 0.65, color=RGBColor(0x0D, 0x1A, 0x2E))
txt(s, "👤  Browser (localhost:3000)", 5.4, 1.25, 2.5, 0.55,
    size=11, color=CYAN, align=PP_ALIGN.CENTER)

# Arrow down
txt(s, "↕  HTTP · React Router", 5.6, 1.85, 2.1, 0.3,
    size=10, color=GRAY_DIM, align=PP_ALIGN.CENTER)

# Frontend
box(s, 2.5, 2.15, 8.3, 1.1, color=RGBColor(0x0F, 0x1F, 0x38))
accent_bar(s, 2.5, 2.15, 8.3, 0.06, BLUE)
txt(s, "⚛  FRONTEND  —  React 18 + Vite + Tailwind CSS  [:3000]",
    2.65, 2.22, 8.0, 0.4, size=13, bold=True, color=BLUE)
txt(s, "SUT Explorer  ·  AI Testing  ·  Cloud Chaos  ·  API Testing  ·  Resilience Demo  ·  apiClient.js (Axios)",
    2.65, 2.58, 8.0, 0.35, size=11, color=GRAY)

# Arrow down
txt(s, "↕  REST/JSON  /api/v1/*", 5.5, 3.25, 2.3, 0.3,
    size=10, color=GRAY_DIM, align=PP_ALIGN.CENTER)

# Backend
box(s, 2.5, 3.55, 8.3, 1.3, color=RGBColor(0x1A, 0x0F, 0x38))
accent_bar(s, 2.5, 3.55, 8.3, 0.06, PURPLE)
txt(s, "⚡  BACKEND  —  FastAPI (Python 3.11)  [:8000]",
    2.65, 3.62, 8.0, 0.4, size=13, bold=True, color=PURPLE)
txt(s, "Routers: ai_testing · cloud_testing · api_testing",
    2.65, 3.99, 6.0, 0.3, size=11, color=GRAY)
txt(s, "Services: ai_evaluator · chaos_engine · test_generator",
    2.65, 4.28, 6.0, 0.3, size=11, color=GRAY)

# Three bottom boxes
services = [
    (0.3, "📚 Sample API\n[:8002]\nBookstore\nAuthor / Book / Order CRUD", EMERALD),
    (4.0, "🤖 Sample Model\n[:8003]\nTitanic RF Classifier\nbad (v1) · good (v2)", AMBER),
    (7.7, "🔴 Microservices\nsvc-users\nsvc-orders\nsvc-inventory", RED),
]
for x, label, color in services:
    box(s, x, 5.05, 3.3, 1.6, color=RGBColor(0x0D, 0x11, 0x17))
    accent_bar(s, x, 5.05, 3.3, 0.06, color)
    txt(s, label, x+0.1, 5.12, 3.1, 1.45, size=11, color=GRAY)

# Docker wrap label
txt(s, "🐳  Docker Compose — testdash-net bridge network",
    0.3, 6.75, 12.7, 0.35,
    size=11, color=GRAY_DIM, align=PP_ALIGN.CENTER)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 5 — AI TESTING
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "Feature 1 — AI Testing", "7-dimensional model evaluation from a single URL", PURPLE)

# Left column — flow
bullet_box(s, [
    "Paste model URL → click Evaluate",
    "Fetches dataset, runs predictions",
    "Computes 7 metrics simultaneously",
    "Shows SHAP feature importances",
    "Adversarial noise perturbation tests",
    "Fairness analysis by demographic group",
    "Auto-generates improvement suggestions",
], 0.5, 1.3, 4.5, 5.6,
    title="How It Works", title_color=PURPLE_LIGHT,
    bg=RGBColor(0x1A, 0x0F, 0x38))

# Right top — metrics grid
metrics = [
    ("Accuracy",   "~75%",  EMERALD),
    ("F1 Score",   "0.76",  BLUE),
    ("AUC-ROC",    "0.82",  PURPLE),
    ("Robustness", "High",  AMBER),
]
for i, (label, val, color) in enumerate(metrics):
    metric_card(s, label, val,
                x=5.3 + (i%2)*2.5,
                y=1.3 + (i//2)*1.25,
                w=2.3, h=1.1, val_color=color)

# Compare mode box
box(s, 5.3, 3.85, 7.5, 2.2, color=RGBColor(0x10, 0x0D, 0x2E))
accent_bar(s, 5.3, 3.85, 7.5, 0.06, PURPLE)
txt(s, "Compare Mode — v1 vs v2", 5.5, 3.92, 7.1, 0.4,
    size=13, bold=True, color=PURPLE_LIGHT)

compare_rows = [
    ("Metric",      "v1 Unoptimized", "v2 Optimized", "Delta"),
    ("Accuracy",    "52%",            "75%",           "↑ +23%"),
    ("AUC-ROC",     "0.54",           "0.82",          "↑ +0.28"),
    ("Robustness",  "Low",            "High",          "↑"),
    ("Suggestions", "6 issues",       "2 issues",      "↓ 4"),
]
for r, row in enumerate(compare_rows):
    cols_x = [5.4, 6.8, 9.1, 11.4]
    is_header = r == 0
    for c, cell in enumerate(row):
        color = GRAY_DIM if is_header else (
            EMERALD if c == 3 and "↑" in cell else
            RED if c == 3 and "↓" in cell else
            (WHITE if c == 2 else GRAY)
        )
        size = 10 if is_header else 12
        txt(s, cell, cols_x[c], 4.32 + r*0.37, 2.1, 0.35,
            size=size, color=color, bold=is_header)

txt(s, "Insight: Same dataset, same task. Proper training = 23% accuracy lift.",
    5.3, 6.1, 7.5, 0.4,
    size=11, color=AMBER_LIGHT, align=PP_ALIGN.CENTER)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 6 — CLOUD CHAOS TESTING
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "Feature 2 — Cloud Chaos Testing",
             "Inject real failures. Measure system resilience.", BLUE)

# Left: what it does
bullet_box(s, [
    "Select service + experiment type",
    "Backend fires chaos via Docker SDK",
    "Real-time job polling every 2s",
    "Timeline events stream progressively",
    "Suggestions appear automatically",
    "Compare fragile vs resilient profiles",
], 0.5, 1.3, 4.3, 4.5,
    title="How It Works", title_color=BLUE_LIGHT,
    bg=RGBColor(0x0F, 0x1F, 0x38))

# Experiments box
bullet_box(s, [
    "kill_container",
    "network_partition",
    "cpu_stress",
    "memory_leak",
], 0.5, 5.85, 4.3, 1.5,
    title="Experiments", title_color=CYAN,
    bg=BG_CARD2, item_size=12)

# Right: comparison table
box(s, 5.1, 1.3, 7.7, 4.1, color=RGBColor(0x0F, 0x1F, 0x38))
accent_bar(s, 5.1, 1.3, 7.7, 0.06, BLUE)
txt(s, "Fragile v1  vs  Resilient v2", 5.3, 1.37, 7.3, 0.45,
    size=14, bold=True, color=BLUE_LIGHT)

rows = [
    ("Metric",        "Fragile v1",   "Resilient v2",  ""),
    ("MTTR",          "45 seconds",   "3.2 seconds",   "↓ 14x faster"),
    ("Availability",  "87%",          "99.5%",         "↑ +12.5%"),
    ("Error Rate",    "73%",          "< 1%",          "↑ Huge"),
    ("Recovery",      "Manual",       "Auto (CB)",     "Automated"),
    ("Suggestions",   "6 issues",     "2 issues",      "↓ 66% fewer"),
]
col_x = [5.2, 7.0, 9.2, 11.3]
for r, row in enumerate(rows):
    is_header = r == 0
    for c, cell in enumerate(row):
        color = (GRAY_DIM if is_header else
                 RED_LIGHT if c == 1 and r > 0 else
                 EMERALD if c == 2 and r > 0 else
                 BLUE_LIGHT if c == 3 else GRAY)
        txt(s, cell, col_x[c], 1.85 + r*0.4, 2.0, 0.38,
            size=11 if is_header else 12, bold=is_header, color=color)

# CB explanation
box(s, 5.1, 5.5, 7.7, 1.7, color=BG_CARD2)
txt(s, "⚡ Circuit Breaker Pattern",
    5.3, 5.57, 7.3, 0.4, size=13, bold=True, color=AMBER)
txt(s, "Resilient v2 opens a circuit breaker within 0.9s of failure.\n"
       "Traffic reroutes automatically. Service auto-restarts.\n"
       "MTTR drops from 45s → 3.2s. Users never see errors.",
    5.3, 5.97, 7.3, 1.1, size=12, color=GRAY)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 7 — API TESTING
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "Feature 3 — API Testing",
             "From one OpenAPI URL to 75 tests with security scanning", EMERALD)

# Left: flow
bullet_box(s, [
    "Paste OpenAPI spec URL",
    "Parser discovers all endpoints + schemas",
    "Auto-generates 75 tests across 4 categories",
    "Deterministic IDs → Run Selected works",
    "Each test fires a real HTTP request",
    "Security findings flagged explicitly",
], 0.5, 1.3, 4.3, 4.5,
    title="How It Works", title_color=EMERALD_LIGHT,
    bg=RGBColor(0x0A, 0x1F, 0x18))

# Stat boxes
stats = [
    ("1 URL", "Input needed", CYAN),
    ("75", "Tests generated", EMERALD),
    ("4", "Test categories", BLUE),
    ("81.3%", "Pass rate", AMBER),
]
for i, (val, label, color) in enumerate(stats):
    metric_card(s, label, val,
                x=0.55 + (i%2)*2.2,
                y=5.9 + (i//2)*0.9,
                w=2.05, h=0.82,
                val_color=color, bg=BG_CARD2)

# Right: categories
categories = [
    ("✅ Positive",  "Happy-path tests. Does the API actually work? POST /books with valid author → 201.",  EMERALD),
    ("❌ Negative",  "Missing required fields, wrong types. Should return 422. Validates error handling.",  RED),
    ("⚠ Edge",      "1000-char strings, zero values, Unicode + emoji. Real-world data extremes.",          AMBER),
    ("🔐 Security",  "SQL injection, XSS, path traversal. 14 findings in Bookstore. No config needed.",    PURPLE),
]
for i, (title, desc, color) in enumerate(categories):
    box(s, 5.1, 1.3 + i*1.42, 7.7, 1.3, color=BG_CARD2)
    accent_bar(s, 5.1, 1.3 + i*1.42, 0.07, 1.3, color)
    txt(s, title, 5.3, 1.37 + i*1.42, 3.5, 0.42,
        size=13, bold=True, color=color)
    txt(s, desc, 5.3, 1.77 + i*1.42, 7.3, 0.72,
        size=12, color=GRAY)

txt(s, '"From just a spec URL — no code written — we found real SQL injection vulnerabilities."',
    0.5, 7.05, 12.3, 0.35,
    size=11, color=EMERALD_LIGHT, align=PP_ALIGN.CENTER)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 8 — RESILIENCE DEMO
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "Feature 4 — Resilience Impact Demo",
             "Visual proof of how chaos affects real users", ORANGE)

bullet_box(s, [
    "Animated service topology diagram",
    "Request particles flow between nodes",
    "Fragile: cascade failure → 73% errors",
    "Particles STALL — traffic blocked",
    "10 user icons flip 😊 → ❌ one by one",
    "Suggestions slide in from the side",
    "Resilient: CB fires → 3.2s recovery",
    "Compare Both: side-by-side panel",
], 0.5, 1.3, 4.5, 5.8,
    title="What You See", title_color=AMBER_LIGHT,
    bg=RGBColor(0x1F, 0x17, 0x00))

# Topology diagram (simplified ASCII-art as text)
box(s, 5.3, 1.3, 7.5, 4.0, color=BG_CARD2)
accent_bar(s, 5.3, 1.3, 7.5, 0.06, ORANGE)
txt(s, "Service Topology", 5.5, 1.37, 7.1, 0.4,
    size=13, bold=True, color=AMBER)

nodes = [
    (6.3, 2.0, "Load\nBalancer", EMERALD),
    (9.2, 2.0, "svc-users\n⚠ CHAOS", RED),
    (6.3, 3.5, "svc-orders", EMERALD),
    (9.2, 3.5, "svc-inventory", EMERALD),
]
for nx, ny, label, color in nodes:
    box(s, nx, ny, 1.7, 0.9, color=RGBColor(0x0D, 0x11, 0x17))
    accent_bar(s, nx, ny, 1.7, 0.05, color)
    txt(s, label, nx, ny+0.1, 1.7, 0.7, size=10, color=color,
        align=PP_ALIGN.CENTER)

# Arrows between nodes
for ax, ay, label in [
    (7.9, 2.35, "→ packets"),
    (7.9, 3.85, "→"),
    (7.0, 2.85, "↓"),
    (9.9, 2.85, "↓"),
]:
    txt(s, label, ax, ay, 1.2, 0.3, size=9, color=AMBER_LIGHT)

# Phase timeline
phases = [
    ("0s",   "All healthy",         EMERALD),
    ("3s",   "Chaos injected",      AMBER),
    ("5s",   "Cascade begins",      RED),
    ("15s",  "Suggestions appear",  PURPLE),
    ("45s",  "Recovery (fragile)",  RED_LIGHT),
    ("3.2s", "Recovery (resilient)",EMERALD),
]
box(s, 5.3, 5.4, 7.5, 1.9, color=RGBColor(0x0D, 0x11, 0x17))
txt(s, "Phase Timeline", 5.5, 5.45, 7.1, 0.35,
    size=11, bold=True, color=ORANGE)
for i, (t, label, color) in enumerate(phases):
    col = 5.4 + (i % 3) * 2.45
    row = 5.85 + (i // 3) * 0.42
    txt(s, f"{t}  {label}", col, row, 2.3, 0.38,
        size=10, color=color)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 9 — TECH STACK
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "Tech Stack", "Every technology choice and why", GRAY)

layers = [
    ("⚛  FRONTEND", [
        "React 18 — component-driven UI",
        "Vite — fast dev server + HMR",
        "Tailwind CSS — utility-first styling",
        "Recharts — SHAP · ROC · confusion matrix charts",
        "Lucide React — icon system",
        "Axios — REST client (apiClient.js)",
        "React Router v6 — SPA navigation",
        "CSS @keyframes — particle animations",
    ], BLUE, RGBColor(0x0F, 0x1F, 0x38)),
    ("⚡  BACKEND", [
        "FastAPI — async Python web framework",
        "scikit-learn — RandomForest · metrics · SHAP",
        "SHAP — model explainability values",
        "Docker Python SDK — container chaos ops",
        "Pydantic v2 — request/response validation",
        "httpx — async HTTP client for model calls",
        "threading — background chaos jobs",
        "hashlib MD5 — deterministic test IDs",
    ], PURPLE, RGBColor(0x1A, 0x0F, 0x38)),
    ("🐳  INFRA", [
        "Docker Compose — all 7 containers",
        "Nginx — frontend static file serving + proxy",
        "testdash-net — Docker bridge network",
        "Python 3.11 — backend + sample services",
        "FastAPI (sample-api) — Bookstore test target",
        "FastAPI (sample-model) — ML model server",
        "In-memory stores — lightweight, no DB needed",
    ], CYAN, BG_CARD2),
]

for i, (title, items, color, bg) in enumerate(layers):
    x = 0.4 + i * 4.35
    box(s, x, 1.3, 4.2, 5.9, color=bg)
    accent_bar(s, x, 1.3, 4.2, 0.07, color)
    txt(s, title, x+0.15, 1.38, 3.9, 0.42,
        size=13, bold=True, color=color)
    for j, item in enumerate(items):
        txt(s, f"▸  {item}", x+0.15, 1.87 + j*0.62, 3.9, 0.55,
            size=11, color=GRAY)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 10 — LIVE DEMO PLAN
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "Live Demo Guide", "Step-by-step walkthrough for judges", AMBER)

steps = [
    ("1", "AI Testing",
     ["Select Original model → Run Evaluation",
      "Walk: Accuracy 75%, SHAP (Sex+Fare dominant), Adversarial drop",
      "Switch to Compare Both → see v1 vs v2 delta table",
      "Point out: same dataset, 23% accuracy improvement"],
     PURPLE),
    ("2", "Cloud Chaos",
     ["Select svc-users · kill_container · Resilient v2 profile",
      "Fire chaos → watch timeline events stream in",
      "Show circuit breaker at 0.9s, recovery at 3.2s",
      "Switch to Compare → Fragile 45s MTTR vs Resilient 3.2s"],
     BLUE),
    ("3", "API Testing",
     ["Load Bookstore spec URL → Generate Tests",
      "Show 75 tests across 4 categories",
      "Check 2-3 boxes → Run Selected (show it works!)",
      "Run All → 81.3% pass, highlight 14 SECURITY FINDINGs"],
     EMERALD),
    ("4", "Resilience Demo",
     ["Click Fragile Demo → watch cascade, users turn ❌",
      "Suggestions slide in one by one",
      "Click Resilient Demo → CB fires, users stay 😊",
      "Click Compare Both → side-by-side panel"],
     ORANGE),
]

for i, (num, title, pts, color) in enumerate(steps):
    x = 0.4 + (i % 2) * 6.5
    y = 1.3 + (i // 2) * 2.95
    box(s, x, y, 6.3, 2.75, color=BG_CARD2)
    accent_bar(s, x, y, 6.3, 0.07, color)
    # Number circle
    box(s, x+0.12, y+0.15, 0.45, 0.45, color=color)
    txt(s, num, x+0.12, y+0.15, 0.45, 0.45,
        size=14, bold=True, color=BG_DARK, align=PP_ALIGN.CENTER)
    txt(s, title, x+0.68, y+0.18, 5.4, 0.42,
        size=14, bold=True, color=color)
    for j, pt in enumerate(pts):
        txt(s, f"▸  {pt}", x+0.15, y+0.7 + j*0.47, 6.0, 0.44,
            size=11, color=GRAY)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 11 — RESULTS & IMPACT
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "Results & Impact", "What TestDash delivers", EMERALD)

big_stats = [
    ("75",     "Tests from\n1 URL",         EMERALD),
    ("81.3%",  "API test\npass rate",        BLUE),
    ("14",     "Security\nfindings",         RED),
    ("23%",    "Model accuracy\nimprovement",PURPLE),
    ("14x",    "Faster MTTR\n(resilient)",   AMBER),
    ("7",      "AI evaluation\ndimensions",  CYAN),
]

for i, (val, label, color) in enumerate(big_stats):
    x = 0.5 + (i % 3) * 4.3
    y = 1.4 + (i // 3) * 2.5
    box(s, x, y, 4.0, 2.1, color=BG_CARD2)
    accent_bar(s, x, y, 4.0, 0.07, color)
    txt(s, val, x, y+0.2, 4.0, 0.95,
        size=48, bold=True, color=color, align=PP_ALIGN.CENTER)
    txt(s, label, x, y+1.1, 4.0, 0.65,
        size=13, color=GRAY, align=PP_ALIGN.CENTER)

txt(s, "Zero code written for test generation  ·  Zero manual chaos scripts  ·  Zero blind spots",
    0.5, 7.05, 12.3, 0.35,
    size=13, bold=True, color=EMERALD_LIGHT, align=PP_ALIGN.CENTER)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 12 — WHAT WE ACTUALLY BUILT (HONESTY SLIDE)
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "What Is Real vs Simulated", "Transparent overview of the implementation", GRAY)

real_items = [
    "scikit-learn RandomForest — real trained model",
    "SHAP values — real explainability computation",
    "Accuracy / F1 / AUC-ROC — real sklearn metrics",
    "Adversarial testing — real Gaussian noise injection",
    "Fairness analysis — real per-group metric computation",
    "Test generation — real OpenAPI spec parsing (rule-based)",
    "HTTP requests — each test case fires a real request",
    "Docker SDK — can kill/restart real containers",
]
simulated_items = [
    "Chaos profiles (fragile/resilient) — scripted events with time.sleep()",
    "No Kubernetes — runs on local Docker Compose only",
    "Test suggestions — hardcoded threshold rules, not AI-driven",
    "Resilience Demo — pure CSS animation + setTimeout scheduler",
    "Sample services — in-memory stores, no persistent database",
]

box(s, 0.5, 1.3, 6.1, 5.7, color=RGBColor(0x0A, 0x1F, 0x18))
accent_bar(s, 0.5, 1.3, 6.1, 0.07, EMERALD)
txt(s, "✅  Real / Genuine", 0.7, 1.38, 5.7, 0.42,
    size=13, bold=True, color=EMERALD_LIGHT)
for j, item in enumerate(real_items):
    txt(s, f"▸  {item}", 0.7, 1.88 + j*0.6, 5.7, 0.55,
        size=12, color=GRAY)

box(s, 6.9, 1.3, 6.0, 5.7, color=RGBColor(0x1F, 0x0A, 0x0A))
accent_bar(s, 6.9, 1.3, 6.0, 0.07, AMBER)
txt(s, "⚠  Simulated / Scripted", 7.1, 1.38, 5.6, 0.42,
    size=13, bold=True, color=AMBER_LIGHT)
for j, item in enumerate(simulated_items):
    txt(s, f"▸  {item}", 7.1, 1.88 + j*1.0, 5.7, 0.85,
        size=12, color=GRAY)

txt(s, "Honest positioning: Real ML evaluation engine. Demo-ready chaos simulation. Production-ready API testing.",
    0.5, 7.06, 12.3, 0.35,
    size=11, color=AMBER_LIGHT, align=PP_ALIGN.CENTER)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 13 — FUTURE ROADMAP
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
slide_header(s, "Future Roadmap", "What comes next", PURPLE)

roadmap = [
    ("🔜  Near-term", [
        "LLM-generated test cases (GPT-4 powered API testing)",
        "Kubernetes / Chaos Mesh integration",
        "Persistent database (PostgreSQL)",
        "Real-time WebSocket metric streaming",
        "CI/CD pipeline integration (GitHub Actions)",
    ], BLUE),
    ("🔮  Mid-term", [
        "Anomaly detection on metric trends (ML-driven alerting)",
        "Multi-cloud support (AWS EKS, GCP GKE)",
        "Custom model framework support (PyTorch, TensorFlow)",
        "Slack / PagerDuty alert integrations",
        "Historical test run comparison",
    ], PURPLE),
    ("🚀  Long-term", [
        "AI-driven root cause analysis",
        "Predictive chaos: ML predicts failure before it happens",
        "Self-healing infrastructure suggestions",
        "Enterprise SSO + RBAC",
        "SaaS offering",
    ], ORANGE),
]

for i, (phase, items, color) in enumerate(roadmap):
    x = 0.4 + i * 4.35
    box(s, x, 1.3, 4.2, 5.9, color=BG_CARD2)
    accent_bar(s, x, 1.3, 4.2, 0.07, color)
    txt(s, phase, x+0.15, 1.38, 3.9, 0.42,
        size=13, bold=True, color=color)
    for j, item in enumerate(items):
        txt(s, f"▸  {item}", x+0.15, 1.9 + j*0.85, 3.9, 0.75,
            size=11, color=GRAY)


# ════════════════════════════════════════════════════════════════════════════════
# SLIDE 14 — THANK YOU
# ════════════════════════════════════════════════════════════════════════════════
s = add_slide()
accent_bar(s, 0, 0,    13.33, 0.1, BLUE)
accent_bar(s, 0, 7.4,  13.33, 0.1, BLUE)

box(s, 1.5, 1.0, 10.3, 5.7, color=RGBColor(0x0D, 0x1A, 0x2E))

txt(s, "Thank You", 1.5, 1.2, 10.3, 1.2,
    size=64, bold=True, color=BLUE, align=PP_ALIGN.CENTER)

txt(s, "Questions?", 1.5, 2.35, 10.3, 0.7,
    size=28, color=WHITE, align=PP_ALIGN.CENTER)

txt(s, "TestDash — AI-Powered Testing Platform\n"
       "AI Testing  ·  Cloud Chaos  ·  API Testing  ·  Resilience Demo",
    1.5, 3.15, 10.3, 0.9,
    size=15, color=GRAY, align=PP_ALIGN.CENTER)

# Summary pills
summary = [
    ("75 tests from 1 URL",     EMERALD),
    ("81.3% API pass rate",     BLUE),
    ("14 security findings",    RED),
    ("3.2s MTTR (resilient)",   AMBER),
    ("7 AI eval dimensions",    PURPLE),
]
for i, (label, color) in enumerate(summary):
    bx = box(s, 1.6 + i*2.08, 4.25, 2.0, 0.55, color=BG_CARD)
    txt(s, label, 1.6 + i*2.08, 4.28, 2.0, 0.5,
        size=11, bold=True, color=color, align=PP_ALIGN.CENTER)

txt(s, "Built by:  Hackathon 2027 Team",
    1.5, 5.1, 10.3, 0.45,
    size=14, color=GRAY, align=PP_ALIGN.CENTER)

txt(s, "Stack: React 18 · FastAPI · scikit-learn · SHAP · Docker Compose · Tailwind CSS",
    1.5, 5.55, 10.3, 0.45,
    size=12, color=GRAY_DIM, align=PP_ALIGN.CENTER)


# ── SAVE ─────────────────────────────────────────────────────────────────────
out = "TestDash_Presentation.pptx"
prs.save(out)
print(f"Saved: {out}  ({len(prs.slides)} slides)")
