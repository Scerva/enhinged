<h1><img src="public/favicon.svg" width="36" alt="" align="top"> enhinged</h1>

Your Hinge data, by the numbers. Drop in the export Hinge emails you and get about thirty stats on how you date, each with a line of commentary.

**[Try it](https://scerva.github.io/enhinged/)**. There's sample data if you don't have an export yet.

<p>
  <img src="docs/card.png" width="270" alt="A blue share card reading: likes per number, 120">
  <img src="docs/report.png" width="520" alt="The top of a report, with standout findings and the share card">
</p>

*Screenshots use made-up sample data.*

## Private by design

The zip is opened, parsed and analyzed in your browser. There is no server, account or AI, and nothing is uploaded. Close the tab and it's gone.

Share cards are drawn on your device too. Only stats without names, messages, prompt answers or cities can go on one.

Page visits are counted with [GoatCounter](https://www.goatcounter.com/), without cookies. It gets the page address, the site you came from, your screen width and what any web request carries, such as your browser type. Nothing from your export or report is sent.

## Get your export

In the Hinge app, open **Settings** and choose **Download My Data**. Hinge emails you a link to a `.zip`, usually within a day or two. Leave it zipped.

## What's in the report

- **The funnel:** likes, matches, replies and numbers given or received, and where people drop off
- **Openers:** reply rate by length, and the line you should retire
- **Conversations:** reply speed, double texts, who carries the chat and who gets the last word
- **Habits:** when you swipe, how often you hit the like limit, what you've spent
- **Trends:** this year against the one before
- **What stands out:** lines that appear only when two or more stats tell a story together
- **A share card:** pick a headline, then save or share the image

The page asks your gender and orientation to pick the wording. You can skip it, and the answers aren't stored or sent.

A stat with too little data behind it is left out.

## How it works

```
export.zip → parse → model → metrics → taglines → report
```

| Folder | What it does |
| --- | --- |
| `src/parse` | Reads the zip and its CSVs |
| `src/model` | Turns rows into matches, messages, likes and sessions |
| `src/metrics` | One file per stat |
| `src/taglines` | Prewritten lines, chosen by the range a result falls in and who the report is for |
| `src/report` | The report page |
| `src/share` | The share card, drawn on a canvas |
| `src/app` | Upload screen and the worker that runs the analysis |

The same export always gets the same lines: the choice is seeded by the data, not random.

## Run it

```bash
npm install
npm run dev      # local server
npm test         # tests, on synthetic exports
npm run build    # type-check and build to dist/
```

`npm run fixture` writes a synthetic export to `fixtures/out`. Real exports are private; `.gitignore` covers `*.zip`, `/exports` and `/real-data`.

Set `VITE_SAMPLE` at build time to show the "Try sample data" link, pointing at a JSON file of `{ "path/in/zip.csv": "csv text" }`.

---

Built with TypeScript, React and Vite by [Sergio Cervantes](https://scerva.github.io). Not affiliated with Hinge.
