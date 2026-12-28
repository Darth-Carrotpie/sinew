# Sinew

**A human body wiki for Claude Code and Codex.** Read the [anatomy chapters](wiki/index.md), follow the [clinical sources](raw/anatomy/2026-12-28-atlas.md) or open [Pain Atlas](pain-atlas/index.html) locally to record a symptom.

Sinew helps a person trace what connects two parts of the body and what a clinician might examine. Its deliverables are editable, cited Markdown chapters. The offline journal uses those same pages. A change to a chapter flows into the next build.

## Recommended setup for personal tracking

**Keep your health records in a private repository you control.** If you already have one, use it for your symptom journal, lab results and visit notes. Sinew provides the tools. Your history stays in your project when you update the skill or start a new session.

You can keep the repository entirely on your computer. If you choose to sync between devices, check that the remote is private and review who has access. Pain Atlas writes unencrypted JSON, and Git history can retain details you later remove.

[Set up a repository journal](pain-atlas/README.md#repository-journal) to save entries directly to your project and review the full history without exporting it each time.

## Pain Atlas quickstart

Open [pain-atlas/index.html](pain-atlas/index.html) in your browser. If you’re on GitHub, download the file first. Pain Atlas works offline without a plugin or server.

Pain Atlas starts in English. Use **EN / LT** in the top-right corner to switch to Lithuanian (*lietuvių*) or back to English. Your browser remembers the choice.

1. In **Log pain**, tap where it hurts on the body map or choose **Add by name**. Check the suggested region. Left and right refer to your own body.
2. Rate the spot from **0** (no pain) to **10** (worst possible). Choose sensations and any movement or position that brought them on. **Examples** explains how each sensation might feel.
3. Choose **Same spot** and tap another view to keep the same number and rating. Use **New spot** to rate a different location.
4. Check the date, time and duration, then choose **Save entry**. In **History**, use **Log again** to copy an entry and update the timing and intensity.

The standalone reader stores entries in your browser. Use **My data** to make a backup before moving the file, changing browsers or clearing site data.

![Pain Atlas showing spot 1 on the left knee in both front and back views, with 6/10, Aching and Walking selected](assets/pain-selector.png)

*In this mock entry, the front and back pins share one rating of 6/10 for an aching left knee.*

## Explore the wiki

| Start with | Follow the links to |
|---|---|
| [Body regions](wiki/anatomy/regions.md) | [Bones](wiki/anatomy/bones.md), [joints and discs](wiki/anatomy/joints.md) |
| [Spinal roots](wiki/anatomy/roots.md) | [Peripheral and cranial nerves](wiki/anatomy/nerves.md) |
| [Movement and pain terms](wiki/anatomy/terms.md) | [Symptom patterns](wiki/anatomy/patterns.md) and [clinical assessments](wiki/anatomy/assessments.md) |
| [When to get help](wiki/anatomy/safety.md) | Source-linked emergency and review thresholds for adults |

For example, start at the [foot](wiki/anatomy/regions.md#foot). Follow [L5](wiki/anatomy/roots.md#l5) and the [common fibular nerve](wiki/anatomy/nerves.md#fibular), then read about [what an examination can distinguish](wiki/anatomy/patterns.md#footdrop). Shared references suggest questions for a visit. They cannot establish a diagnosis.

## Install from GitHub

Run the commands for your CLI in a terminal. The first adds [Darth-Carrotpie/sinew](https://github.com/Darth-Carrotpie/sinew) as `sinew-marketplace`. The second installs the `sinew` plugin.

**[Claude Code](https://code.claude.com/docs/en/plugins/install)**

```sh
claude plugin marketplace add Darth-Carrotpie/sinew
claude plugin install sinew@sinew-marketplace
```

Inside Claude Code, you can instead run `/plugin marketplace add Darth-Carrotpie/sinew` followed by `/plugin install sinew@sinew-marketplace`.

**[Codex CLI](https://developers.openai.com/codex/cli/reference/#codex-plugin)**

```sh
codex plugin marketplace add Darth-Carrotpie/sinew
codex plugin add sinew@sinew-marketplace
```

To install from a local checkout, replace `Darth-Carrotpie/sinew` in the `marketplace add` command with the absolute path to the checkout. The second command stays the same.

## Example requests

Start a new session in your project. In Claude Code, prefix your request with `/sinew:sinew`. In Codex, type `$sinew` and select the Sinew skill (`sinew:sinew`).

Questions, research, audits and journal reviews are read-only by default. Ask explicitly to create or update a wiki, rebuild the journal or save a report.

- “Set up Pain Atlas in my private health repository. Preserve my existing records and show me how to import my browser entries.”
- “Start a human body wiki in this project. Keep the existing research and add links to the anatomy chapters.”
- “Compare knee pain with pain referred from the hip. Cite the wiki and tell me what an examination could clarify.”
- “Check the sources behind the shoulder chapter, update the relevant nerves and joints, then rebuild the journal.”
- “Prepare a visit summary from this selected export. Count a spot seen from four angles once.”

## Maintain the deliverables

The [skill](skills/sinew/SKILL.md) follows the [LLM-wiki](https://github.com/Darth-Carrotpie/karpathy-llm-wiki) convention of keeping source records, compiled chapters, a linked index and an operation log. Sinew works on its own. [Maintenance guide](skills/sinew/references/maintaining.md) · [Journal guide](pain-atlas/README.md)

Use Python 3.10+ from the repository root. These commands are read-only. `connect` follows the same direct links as Pain Atlas. `show` includes chapter anchors, review dates and sources. `check` reports each chapter’s review date and flags stale HTML.

```sh
python -X utf8 skills/sinew/scripts/atlas.py find "lower back"
python -X utf8 skills/sinew/scripts/atlas.py connect lumbar foot
python -X utf8 skills/sinew/scripts/atlas.py show l5 fibular
python -X utf8 skills/sinew/scripts/atlas.py check
```

After editing the chapters, rebuild and verify the standalone journal.

```sh
python -X utf8 skills/sinew/scripts/atlas.py build
python -X utf8 skills/sinew/scripts/atlas.py check
```

To initialise a separate project, replace PROJECT with its directory. The seed command creates missing chapters, source records and a standalone journal. It preserves any existing wiki index and log, and stops before writing if a destination chapter, source or journal differs. Add links to the chapters in a pre-existing index. Subsequent research belongs in the destination project's own chapters. Keep custom content in source control and merge updates deliberately.

```sh
python -X utf8 skills/sinew/scripts/atlas.py seed PROJECT
python -X utf8 skills/sinew/scripts/atlas.py --project PROJECT build
python -X utf8 skills/sinew/scripts/atlas.py --project PROJECT check
```

### Summarise a journal

The optional `journal` command uses Node.js 18+ to run Pain Atlas’s own backup reader. Replace BACKUP.json with a selected local export. Omit the filters to summarise the whole file.

```sh
python -X utf8 skills/sinew/scripts/atlas.py journal "BACKUP.json" --region knee --side Left
```

The command prints a visit summary, counts and a chronological trend without writing files or including free text. See the [journal guide](pain-atlas/README.md) for date filters, JSON output and privacy limits.

### Test a change

Run `python -B -m unittest discover -s tests` and `node --test tests/engine.test.cjs tests/session.test.cjs` with Node 18+. Open the HTML offline and check the [four-view workflow](pain-atlas/README.md). For plugin changes validate with `claude plugin validate . --strict` and test both marketplace installs in clean profiles. Keep the version in [plugin.json](plugin.json) and [.claude-plugin/plugin.json](.claude-plugin/plugin.json) in sync for releases.

The [skill behaviour checks](tests/skill-evals.md) use a disposable project and synthetic export to test a fresh session’s handling of citations, privacy, ambiguous requests and read-only audits.

The optional `node tests/browser.cjs` integration test uses `playwright-core` and an installed Chrome, or a Chromium browser selected through `BROWSER_PATH`. It checks chapter dates, comparisons, trends, old entries, four-view scoring and patient side in an isolated offline context.

Run `node tests/session-browser.cjs` in the same environment with port 48676 free. It runs the local helper with a disposable project and synthetic data in a separate browser profile.

## Scope and distribution

See the [wiki index](wiki/index.md) for each chapter’s review date. A targeted review of adult anatomy texts, peer-reviewed clinical reviews, studies and guidelines informs these chapters. The initial edition groups smaller bones, nerves and related joints. It is not exhaustive or clinically validated. Verify care guidance for your setting. The app runs offline and opens external citations only when selected.

Keep journal exports, patient information and private Git history outside this repository. The bundled body outline was adapted from the originating health project's symptom chart. The profiles are original schematic drawings.

## License

Sinew is available under the [MIT License](LICENSE). The standalone Pain Atlas HTML includes the same notice. Linked publications and attributed excerpts remain subject to their respective owners’ terms.
