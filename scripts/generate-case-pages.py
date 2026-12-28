"""Generate dedicated static Pages entrypoints for every case in data/archive.json."""
import html
import json
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
cases = json.loads((root / "data/archive.json").read_text(encoding="utf-8"))["cases"]
for case in cases:
    case_id, name, intro = (html.escape(case[key], quote=True) for key in ("id", "name", "intro"))
    slug = case["id"]
    if not slug or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789-" for c in slug):
        raise ValueError("Unsafe case slug")
    page = root / "cases" / slug / "index.html"
    page.parent.mkdir(parents=True, exist_ok=True)
    page.write_text(f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="{intro}"><meta name="theme-color" content="#111318">
<title>{name} | rs2b2t Drama Archive</title>
<link rel="stylesheet" href="../../styles.css"><link rel="stylesheet" href="../../case.css">
<script src="../../case.js" defer></script>
</head>
<body class="case-page" data-case="{case_id}">
<header class="topbar"><div class="brand"><a href="../../" class="mark" aria-label="Drama archive home">R<span>2</span></a><div><strong>rs2b2t</strong><small>THE DRAMA ARCHIVE</small></div></div><nav aria-label="Main navigation"><a class="nav" href="../../#calendar">Calendar</a><a class="nav active" href="../../#stories" aria-current="page">Case files</a><a class="nav" href="../../#archive">All incidents</a><a class="nav hs-nav" href="../../#highscores">Highscores</a></nav></header>
<main class="case-main">
 <nav class="case-crumbs" aria-label="Breadcrumb"><a href="../../#stories">← All case files</a><span>/</span><span>Case study</span></nav>
 <header class="case-hero" id="caseHero"><p class="kicker" id="caseTag">CASE FILE</p><h1 id="caseTitle">{name}</h1><p class="case-intro" id="caseIntro">{intro}</p><div class="case-actions"><button class="secondary" id="copyCase">Copy case link</button><a class="secondary" href="../../#stories">Browse all cases</a><span role="status" id="copyStatus"></span></div></header>
 <div id="caseLoading" role="status">Loading the case timeline…</div>
 <div id="caseContent" hidden>
  <div id="caseStats" class="case-stats" aria-label="Case statistics"></div>
  <nav id="caseChapters" class="case-chapters" aria-label="Case chapters" hidden></nav>
  <div class="case-layout">
   <section class="case-timeline" aria-labelledby="timelineHeading">
    <div class="case-tools"><div><h2 id="timelineHeading">The timeline</h2><p>Read the milestones in order, then open the original chat.</p></div><div class="case-controls"><button class="secondary compact" id="expandAll">Expand all</button><button class="secondary compact" id="collapseAll">Collapse all</button><label class="case-toggle"><input type="checkbox" id="keyOnly"> Key sources only</label></div></div>
    <div id="caseTimeline"></div>
    <section class="panel case-outcome"><p class="kicker">WHERE IT LEFT OFF</p><h2>Outcome</h2><p id="caseOutcome"></p></section>
   </section>
   <aside class="case-side" aria-label="Case navigation">
    <section class="panel case-side-panel"><h2>Jump to a milestone</h2><nav id="caseContents" aria-label="Timeline contents"></nav></section>
    <section class="panel case-side-panel"><h2>Participants</h2><p>Display aliases in source windows · links open player highscores.</p><div id="caseParticipants"></div></section>
    <section class="panel case-side-panel"><h2>More case files</h2><div id="caseRelated"></div></section>
   </aside>
  </div>
  <p class="case-note">These are editorial summaries of conversation windows, not findings of fault. Source text is reproduced with marked privacy redactions where needed. Discord links require server access. Dates and times are as exported.</p>
 </div>
 <noscript><p>Enable JavaScript to view the linked messages and interactive timeline.</p></noscript>
</main>
<footer><span>rs2b2t / Discussion archive</span><a href="../../#stories">All case files ↑</a></footer>
</body>
</html>
''', encoding="utf-8")
print(f"Generated {len(cases)} case pages")
