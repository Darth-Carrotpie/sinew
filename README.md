# Sinew

**A human body wiki for Claude Code and Codex.** Read the [anatomy chapters](wiki/index.md), follow the [clinical sources](raw/anatomy/2026-12-28-atlas.md) or open [Pain Atlas](pain-atlas/index.html) locally to record a symptom.

Sinew helps a person trace what connects two parts of the body and what a clinician might examine. Its deliverables are editable, cited Markdown chapters. The offline journal uses those same pages. A change to a chapter flows into the next build.

## Explore the wiki

| Start with | Follow the links to |
|---|---|
| [Body regions](wiki/anatomy/regions.md) | [Bones](wiki/anatomy/bones.md), [joints and discs](wiki/anatomy/joints.md) |
| [Spinal roots](wiki/anatomy/roots.md) | [Peripheral and cranial nerves](wiki/anatomy/nerves.md) |
| [Movement and pain terms](wiki/anatomy/terms.md) | [Symptom patterns](wiki/anatomy/patterns.md) and [clinical assessments](wiki/anatomy/assessments.md) |
| [When to get help](wiki/anatomy/safety.md) | Source-linked emergency and review thresholds for adults |

For example, start at the [foot](wiki/anatomy/regions.md#foot). Follow [L5](wiki/anatomy/roots.md#l5) and the [common fibular nerve](wiki/anatomy/nerves.md#fibular), then read about [what an examination can distinguish](wiki/anatomy/patterns.md#footdrop). Shared references suggest questions for a visit. They cannot establish a diagnosis.

## Install from a local checkout

The repository is a single-plugin marketplace. Its marketplace ID is `sinew-marketplace` and the plugin and skill are both `sinew`. Use the absolute path to the checkout in place of PATH_TO_SINEW. The commands below run in a terminal.

**Claude Code**

```sh
claude plugin marketplace add PATH_TO_SINEW
claude plugin install sinew@sinew-marketplace
```

**Codex CLI**

```sh
codex plugin marketplace add PATH_TO_SINEW
codex plugin add sinew@sinew-marketplace
```

After hosting on GitHub, replace PATH_TO_SINEW with `OWNER/sinew`. Once installed, open the destination project and ask Claude Code with `/sinew:sinew` or Codex with `$sinew`. See [Claude’s marketplace guide](https://code.claude.com/docs/en/plugin-marketplaces) and [OpenAI’s plugin guide](https://developers.openai.com/plugins/build/plugins).

## Example requests

- “Start a human body wiki in this project. Keep the existing research and add links to the anatomy chapters.”
- “Compare knee pain with pain referred from the hip. Cite the wiki and tell me what an examination could clarify.”
- “Check the sources behind the shoulder chapter, update the relevant nerves and joints, then rebuild the journal.”
- “Prepare a visit summary from this selected export. Count a spot seen from four angles once.”

## Maintain the deliverables

The [skill](skills/sinew/SKILL.md) follows the [LLM-wiki](https://github.com/Darth-Carrotpie/karpathy-llm-wiki) convention of keeping source records, compiled chapters, a linked index and an operation log. Sinew works on its own. [Maintenance guide](skills/sinew/references/maintaining.md) · [Journal guide](pain-atlas/README.md)

From this repository root, use Python 3.10+ and its standard library.

```sh
python -X utf8 skills/sinew/scripts/atlas.py find "lower back"
python -X utf8 skills/sinew/scripts/atlas.py connect lumbar foot
python -X utf8 skills/sinew/scripts/atlas.py show l5 fibular
python -X utf8 skills/sinew/scripts/atlas.py build
python -X utf8 skills/sinew/scripts/atlas.py check
```

To initialise a separate project, replace PROJECT with its directory. The seed command creates missing chapters, source records and a standalone journal. It preserves any existing wiki index and log, and stops before writing if a destination chapter, source or journal differs. Add links to the chapters in a pre-existing index. Subsequent research belongs in the destination project's own chapters. Keep custom content in source control and merge updates deliberately.

```sh
python -X utf8 skills/sinew/scripts/atlas.py seed PROJECT
python -X utf8 skills/sinew/scripts/atlas.py --project PROJECT build
python -X utf8 skills/sinew/scripts/atlas.py --project PROJECT check
```

### Test a change

Run `python -B -m unittest discover -s tests` and `node --test tests/engine.test.cjs` with Node 18+. Open the HTML offline and check the [four-view workflow](pain-atlas/README.md). For plugin changes validate with `claude plugin validate . --strict` and test both marketplace installs in clean profiles. Keep the version in [plugin.json](plugin.json) and [.claude-plugin/plugin.json](.claude-plugin/plugin.json) in sync for releases.

The optional `node tests/browser.cjs` integration test uses `playwright-core` and an installed Chrome, or a Chromium browser selected through `BROWSER_PATH`. It uses synthetic records in an isolated offline context and checks that old entries upgrade correctly, four views share one score and opposite knees stay distinct.

## Scope and distribution

Reviewed 28 December 2026. A targeted review of adult anatomy texts, peer-reviewed clinical reviews, studies and guidelines informs these chapters. The initial edition groups smaller bones, nerves and related joints. It is not exhaustive or clinically validated. Verify care guidance for your setting. The app runs offline and opens external citations only when selected.

Keep journal exports, patient information and private Git history outside this repository. The bundled body outline was adapted from the originating health project's symptom chart. The profiles are original schematic drawings.

## License

Sinew is available under the [MIT License](LICENSE). The standalone Pain Atlas HTML includes the same notice. Linked publications and attributed excerpts remain subject to their respective owners’ terms.
