# Maintaining a Sinew wiki

## What to deliver

Use this workflow for requested wiki changes. For research or audits alone, report findings in chat without writing or rebuilding.

Edit the affected chapters in `wiki/anatomy/`. Preserve a dated evidence trail in `raw/anatomy/`, a navigable `wiki/index.md` and an operation entry in `wiki/log.md`. The [bundled chapters](../../../wiki/index.md) demonstrate the format. A project may also have its own narrative pages alongside these chapters. The compiler reads only regions, bones, joints, nerves, roots, terms, patterns, assessments and safety.

### Evidence

Keep the initial register immutable. For each new source, add a dated Markdown file with a title, origin, collection date, publication date if known, and an identifying source line. Use a unique short key, the publication title and a direct HTTPS link. Include a short permissible excerpt or a precise locator for the relevant passage. Never save an entire copyrighted article without permission.

See [an example source record](../../../raw/anatomy/2026-12-28-musculocutaneous.md). Link the file from the relevant chapter’s `> Raw:` line, retaining links to earlier material. Use the identical source title and URL on the entry. When evidence changes, add a new source and explicitly explain the change or conflict. Keep observations from individual patients out of this evidence base.

### Entries

Use [the nerves chapter](../../../wiki/anatomy/nerves.md#musculocutaneous) as a model. Each entry has these parts in order, separated by blank lines.

1. An HTML anchor with a unique, stable, lower-case ID, then a level-three heading. Never rename a region ID used by stored journals.
2. An optional **Search terms** line with plain keywords separated by spaced middle dots. Search terms may include related tests and branches.
3. One plain-language paragraph. Explain the structure or question first, how it relates to movement or sensation, then relevant overlap or uncertainty. This paragraph also appears in the HTML reader.
4. A **Related** line containing Markdown links to other anchors. Use the destination heading as link text. Every link must resolve within these chapters.
5. A **Sources** line containing direct Markdown links to the citations in that chapter’s raw files. Separate multiple links with spaced middle dots.

Use level-two urgency headings and one bullet per warning in [safety](../../../wiki/anatomy/safety.md). Each bullet has an indented source line. Keep care thresholds separate from anatomical possibilities. For new map regions, update the plugin’s landmark table, side rules and map tests together.

### Finish

Each chapter has one `> Updated: YYYY-MM-DD` line for its last evidence review. Advance it only for a chapter you reviewed. Keep its index date and summary in sync. Formatting, link repairs and HTML builds alone leave review dates unchanged. Record the scope of partial reviews in the log.

Add a brief dated log entry pointing to source records and the reason for the change. Follow the project’s existing wiki conventions. With karpathy-llm-wiki, publish index changes via its snapshot helper and append through its log helper. Never replace a live shared index with a stale copy.

Run the following from the plugin root. For its own checkout omit `--project PROJECT`.

```sh
python -X utf8 skills/sinew/scripts/atlas.py --project PROJECT build
python -X utf8 skills/sinew/scripts/atlas.py --project PROJECT check
```

Review the diff, open the rebuilt journal in a clean browser profile and follow the affected entry’s links. Report the pages changed, evidence added, limits and anything unresolved. A successful build establishes consistency between pages and HTML. Clinical review is a separate task.

Pain Atlas uses English by default. Keep Lithuanian translations of chapter titles, entry names, search terms, summaries and safety guidance in `assets/atlas.lt.json` under the skill directory. Each key matches the exact English text. An edited passage appears in English until its translation is updated. Interface strings live in `assets/ui.lt.json`. Preserve numbered placeholders and keep saved values independent of display language.
