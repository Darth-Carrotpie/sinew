# Pain Atlas

[Open Pain Atlas](index.html) · [Body wiki](../wiki/index.md) · [When to get help](../wiki/anatomy/safety.md)

Download `index.html` and open the saved file in a current browser. No sign-in, server or installation is required. For urgent symptoms, check **When to get help** and seek care without waiting to finish the form.

English (**EN**) is the default. Choose **LT** in the top-right corner for Lithuanian. The interface, anatomy articles and visit reports switch languages together. You can search in either language, including without Lithuanian accents. Your notes and the original source titles stay as written. The browser stores your preference separately from the journal.

<a id="repository-journal"></a>
## Repository journal

**For ongoing tracking, we recommend a private health repository of your own.** You can reuse an existing one or start a local Git repository. Keep it separate from the Sinew source and plugin installation. The complete journal lives in `records/pain-atlas.json` and remains available across sessions and upgrades.

1. In your private project, create `pain-atlas/storage.json` containing `{"journal":"records/pain-atlas.json"}`.
2. Keep any existing `records/pain-atlas.json`. If the file is missing, use a valid Pain Atlas backup or initialise a new journal with `{"format":"pain-atlas/2","entries":[]}`.
3. From the Sinew checkout, replace PROJECT with the path to your private repository. Run the first command only for a project that needs the initial wiki. The build reads the storage setting and wiki without embedding your journal.

```sh
python -X utf8 skills/sinew/scripts/atlas.py seed PROJECT
python -X utf8 skills/sinew/scripts/atlas.py --project PROJECT build
python -X utf8 skills/sinew/scripts/atlas.py --project PROJECT check
```

Start `node pain-atlas/session-host.cjs` in the project using Node.js 18+ or double-click `Start-session.cmd` on Windows. The private link opens the complete journal. Saves write the file directly. Stopping the helper leaves the journal in place. Keep the link private. The helper listens on the loopback interface and accepts one project file. A changed version on disk blocks stale writes.

For earlier browser entries, open the original offline page in the same profile. Choose **Connect journal** and enter the printed code, or use the printed file link. Choose **Import browser history** and review the counts before importing. New entries include all notes. A matching entry can gain missing text when its other fields agree. An entry with conflicting details stays in the browser for review. **Review browser copy** permits removing a verified duplicate after a fresh comparison.

Use `python -X utf8 skills/sinew/scripts/atlas.py --project PROJECT journal PROJECT/records/pain-atlas.json` to summarise the entire history. Use filters to narrow the selection.

**Save entry** updates the local file. You decide when to commit or sync changes. If you use a remote, verify its privacy and who has access before pushing. The journal is unencrypted, and Git history may retain edited or deleted information.

## Mark a spot from several angles

1. Choose **Front**, **Back**, **Left** or **Right** and tap the location. The side is the patient's own. **Pair** shows front and back. **All 4** shows every angle. **Add by name** places an approximate mark without a pointer.
2. Check the suggested region. The pencil lets you correct it and describe the exact location. Rate the pain for this numbered spot from 0 to 10 and add sensations. Hover over a sensation or focus it with the keyboard for a comparison. **Examples** shows them all without changing your selections.
3. Choose **Same spot**. Switch views and tap to place the same number in another projection. The guide shows the height of the first mark. In a side view, choose where the spot lies from front to back. The patient’s side and rating stay fixed. For example, a left knee remains a left knee when viewed from the right.
4. Tap again in a marked view to reposition that projection. Use the × beside a view name to remove one projection. The × on the numbered spot removes all its projections. With **Add view by name**, choose an angle for an approximate mark and refine it on the map.
5. Choose **New spot** for a separate site or different pain rating. Select a numbered row to work on that site again.
6. Choose any movement or position that brought on the pain. Its direction is independent of the side you marked. Use **Pain occurs only then** if the pain occurs exclusively in the selected situation. **More options** includes other movements and activities. These choices apply to the whole entry.
7. Check the date and local time. Choose the closest duration, from **Under 1 min** to **Over 5 years**, or select **Ongoing** or **Unknown**. You can describe the exact duration, order of symptoms, impact or relief in the notes. Choose **Save entry**.

The four angles are separate observations. The journal cannot infer tissue depth, calculate a 3D position or identify which structure caused pain. Mark only angles that help communicate the experience.

## History and visit report

In **History**, **Edit** corrects the saved episode. **Log again** starts a separate entry at the current local date and time. The compact form shows the saved pins on their original views. Select a pin or numbered row to change its rating. The previous ratings and duration are prefilled.

The copy includes sensations, movements, exact locations, notes, impact and relief. Choose **Edit** in the compact form to review or change any of them. Changes to time, duration and ratings carry over to the full form. **Save entry** keeps the original and adds the copy to History.

The graph shows the peak matching rating in each of the latest 20 matching entries. Equal spacing represents entries. Days without entries are unknown. Counts reflect distinct recorded episodes. A zero is an explicit observation.

Use **History** filters for dates, location and side before selecting **Visit report**. From other tabs the report includes all saved entries. The preview groups all angles under one numbered site and score. Exact-location text, impact, relief and notes are off by default. Turning them on can expose notes for the entire episode, including other sites. Review the content before using **Print / Save PDF** for maps or **Save text** for a message. The app sends nothing.

**Anatomy** lets you follow cited links and compare two regions. The comparison shows only references linked directly from both regions. The counts include both sides across all saved entries. A shared reference or a recurring pair cannot establish a common cause.

Each article lists its chapter’s review date beside its sources. **When to get help** displays its own review date. Open **About & sources** for the full list.

## Summarise a selected backup locally

Use **My data → Download JSON backup** and keep the file outside the repository. A backup contains the entire journal. To share only selected observations, use the filtered **Visit report** instead.

With Python 3.10+ and Node.js 18+, run these commands from the Sinew plugin root. Replace BACKUP.json with the path to one selected backup. For a separate wiki, insert `--project PROJECT` before `journal`.

```sh
python -X utf8 skills/sinew/scripts/atlas.py journal "BACKUP.json"
python -X utf8 skills/sinew/scripts/atlas.py journal "BACKUP.json" --from 2026-01-01 --to 2026-01-31 --region knee --side Left
```

The optional dates include both endpoints in local time. Use a region ID from `atlas.py find` and the patient’s side (`Left`, `Right` or `Centre`). Add `--json` for structured output.

The command validates the selected file, applies the filters and prints a summary without saving anything. Entries, recorded days and numbered spots have separate totals. Location, symptom and activity counts each count an item once per matching entry. A spot seen from several angles counts once. The trend shows the highest matching rating in each of the latest 20 matching entries, oldest first. Zero is a score. Missing days stay unknown.

The summary excludes record IDs, map coordinates, exact-location text, notes, impact and relief. Times and symptom counts can still be sensitive. Review the output before sharing it.

## Standalone storage and upgrades

Browser storage and exports are **unencrypted**. Work on a private device and keep backups outside Git. Moving the HTML, using a different browser or profile, private browsing and clearing site data can hide or erase entries. If storage is unavailable, the journal warns you to export before closing. Use one tab at a time.

Use **My data → Download JSON backup** before changing devices or replacing a file. Restore a backup through **My data**. Review the preview before importing. New IDs are added. Matching IDs are skipped, with conflicts counted separately. Original single-view records and backups remain readable. The next save writes version 2 with a list of marks per spot. Keep an original backup if you still use the older app.

Older entries keep their original duration range until you choose another one. Earlier versions of Pain Atlas may not recognize the new ranges, movements or sensations.

The local storage key remains `pain-atlas-v1` for continuity. A backup uses `pain-atlas/2` and contains an array of episodes. Each episode has an ID, local time without timezone, duration, activities, notes, impact, relief and up to 40 spots. The `activities` list includes movements and positions. The optional `triggerOnly` flag records **Pain occurs only then**. Each spot has one region, one patient side, one rating, qualities, optional detail and one to four unique marks. Each mark records a view and coordinates in drawing units. The x axis is positive toward the viewer’s right and y increases from the crown. Never commit a personal backup or report.
