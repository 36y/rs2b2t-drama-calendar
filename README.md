# rs2b2t Drama Archive

Interactive static website for the rs2b2t Discord discussion archive, July–December 2026.

## Deploy on GitHub Pages

In the repository **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/ (root)**, then save. Pages will serve `index.html`, `styles.css`, `app.js` and `data/`. The site uses relative paths and has no build dependencies.

To preview locally, run `python -m http.server 8000` from the repository root and open http://localhost:8000 in your browser.

## What is included

- Calendar across six months, with filters and a searchable incident index.
- 326 labelled conversation windows; 220 optional unreviewed candidate windows.
- Ten detailed, source-linked case files with chronological milestones.
- A source-message sequence for each incident; individual links open Discord and require permission.
- Shareable incident links, local conversation replay, and filtered CSV export.

The supplied six channel exports contain 56,957 non-empty text messages. The labels are editorial descriptions, **not** findings of misconduct; unreviewed candidates may be false positives. Windows can overlap or represent different stages of a continuing conversation. Dates/times are copied as displayed in the exports. Image-only, attachment-only and voice material were not interpreted.

This public repository intentionally does **not** contain verbatim message bodies or the raw Discord export. The optional private replay JSON (provided separately to the archive owner) can be loaded in the site via **Load private replay**. Its text stays in local browser memory and is not uploaded. Refreshing clears it.

## Data layout

`data/archive.json` contains source coverage and case files. The numbered files contain incident records by month. Each public source sequence contains tuples of export time, index into displayed aliases, Discord message ID and key-source indicator. The optional replay file uses the format:

```json
{"format":"rs2b2t-private-replay-v1","messages":{"DISCORD_MESSAGE_ID":"Original text"}}
```

Only use a replay file you are authorized to access. Do not commit the private replay or raw exports to this public repository.
