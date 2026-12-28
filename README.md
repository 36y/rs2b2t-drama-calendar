# rs2b2t Drama Archive

Interactive static website for the rs2b2t Discord discussion archive, July–December 2026.

## Deploy on GitHub Pages

In the repository **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/ (root)**, then save. Pages will serve `index.html`, `styles.css`, `app.js` and `data/`. The site uses relative paths and has no build dependencies.

If no Pages build appears in **Actions** after enabling Pages, make a small commit to `main` from your own GitHub account (with a verified email address). GitHub Pages may require a push by an administrator before it publishes from a branch. The expected site URL is https://36y.github.io/rs2b2t-drama-calendar/.

To preview locally, run `python -m http.server 8000` from the repository root and open http://localhost:8000 in your browser.

## What is included

- Calendar across six months, with filters and a searchable incident index.
- 364 labelled conversation windows; 220 optional unreviewed candidate windows; 19 case-only context windows (not counted in the drama highscores).
- Eleven dedicated, shareable case-study pages at `cases/<case-id>/`, with chronological milestones, inline expandable transcripts, source links, participant links and a case index.
- A verbatim chronological message sequence for each indexed incident, with marked privacy redactions where needed and an original Discord link beside every message.
- Shareable incident links, local conversation replay, and filtered CSV export.
- Highscores tab with sortable participation counts, unique source messages, key-source appearances, filters, player profiles, comparisons, co-participants, case-file links and source-linked incident histories. Highscores count appearances, not who started arguments or who was at fault; candidate windows are excluded by default.

The supplied six channel exports contain 56,957 non-empty text messages. The labels are editorial descriptions, **not** findings of misconduct; unreviewed candidates may be false positives. Windows can overlap or represent different stages of a continuing conversation. Dates/times are copied as displayed in the exports. Image-only, attachment-only and voice material were not interpreted.

The site includes original text for 6,653 unique messages across indexed discussion and case-only context windows, with sensitive identifiers, links and certain sensitive content marked as omitted. The raw ZIP and unrelated server history are not in the repository. The optional private replay JSON (provided separately to the archive owner) restores original unredacted text in local browser memory via **Load private replay**. It is not uploaded. Refreshing clears it.

## Data layout

`data/archive.json` contains source coverage and case files. The numbered files contain incident records by month. Dedicated case pages share `case.js` and `case.css`; regenerate the static entrypoints after adding or renaming a case with `python scripts/generate-case-pages.py` from the repository root. Legacy `#case=<case-id>` links redirect to the dedicated pages. The messages-MM.json files contain corresponding public message text, with marked redactions where needed. Each public source sequence contains tuples of export time, index into displayed aliases, Discord message ID and key-source indicator. The optional replay file uses the format:

```json
{"format":"rs2b2t-private-replay-v1","messages":{"DISCORD_MESSAGE_ID":"Original text"}}
```

Only use a replay file you are authorized to access. Do not commit the private replay or raw exports to this public repository.
