"""Sinew repository, wiki and publication checks. No external packages or network."""
from itertools import combinations
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skills/sinew/scripts/atlas.py"
sys.path.insert(0, str(SCRIPT.parent))
import atlas
sys.path.pop(0)


def run(*args, expect_ok=True):
    result = subprocess.run([sys.executable, "-X", "utf8", "-B", SCRIPT, *args], cwd=ROOT,
                            encoding="utf-8", capture_output=True)
    if (result.returncode == 0) != expect_ok:
        raise AssertionError(result.stdout + result.stderr)
    return result.stdout if expect_ok else result.stderr


class TestBodyWiki(unittest.TestCase):
    def test_manifests(self):
        def read(name):
            return json.loads((ROOT / name).read_bytes())
        claude = read(".claude-plugin/marketplace.json")
        codex = read(".agents/plugins/marketplace.json")
        a, b = read("plugin.json"), read(".claude-plugin/plugin.json")
        self.assertEqual(claude["name"], codex["name"])
        self.assertEqual(claude["plugins"][0]["source"], "./")
        self.assertEqual(codex["plugins"][0]["source"], {"source": "local", "path": "./"})
        self.assertEqual({a["name"], b["name"], claude["plugins"][0]["name"],
                          codex["plugins"][0]["name"]}, {"sinew"})
        self.assertEqual(a["version"], b["version"])
        self.assertEqual({a["license"], b["license"]}, {"MIT"})
        notice = (ROOT / "LICENSE").read_text(encoding="utf-8").strip()
        self.assertIn(notice, (ROOT / "pain-atlas/index.html").read_text(encoding="utf-8"))
        self.assertIn("name: sinew", (ROOT / "skills/sinew/SKILL.md").read_text(encoding="utf-8"))

    def test_local_links(self):
        for path in ROOT.rglob("*.md"):
            for target in re.findall(r"\]\(([^)]+)\)", path.read_text(encoding="utf-8")):
                if target.startswith("https://"):
                    continue
                dest, _, anchor = target.partition("#")
                resolved = (path.parent / dest).resolve() if dest else path
                self.assertTrue(resolved.is_relative_to(ROOT) and resolved.is_file(), (path, target))
                if anchor:
                    text = resolved.read_text(encoding="utf-8")
                    self.assertRegex(text, "<a id=['\"]" + re.escape(anchor) + "['\"]></a>")

    def test_journal_and_search(self):
        self.assertIn("directed links", run("check"))
        self.assertIn("lumbar [Region]", run("find", "lower back"))
        self.assertIn("l5 [Spinal root]", run("connect", "lumbar", "foot"))
        self.assertIn("https://", run("show", "l5", "fibular"))

    def test_lithuanian_bundle(self):
        html = (ROOT / "pain-atlas/index.html").read_text(encoding="utf-8")
        data = json.loads(html.split('<script id="data" type="application/json">')[1].split("</script>")[0])
        translations = data["atlasLt"]
        for chapter in data["chapters"].values():
            self.assertTrue(translations[chapter["title"]])
        for node in data["nodes"].values():
            for text in [node["name"], node["summary"], *node.get("aliases", [])]:
                self.assertTrue(translations[text])
        for group in data["safety"]:
            self.assertTrue(translations[group["title"]])
            for item in group["items"]:
                self.assertTrue(translations[item["text"]])
        for en, lt in data["lt"].items():
            self.assertTrue(lt)
            self.assertCountEqual(re.findall(r"\{\d+\}", en), re.findall(r"\{\d+\}", lt), en)

    def test_connections_match_pain_atlas_for_every_region_pair(self):
        nodes = atlas.load()[0]["nodes"]
        regions = [key for key, node in nodes.items() if node["type"] == "Region"]
        cases = list(combinations(regions, 2))
        cases += [("knee", "knee"), ("foot", "lumbar", "foot"), ("shin", "foot", "lumbar")]
        # Compare actual implementations in one process per runtime, including display order.
        script = """
          const E = require('./skills/sinew/assets/engine.js');
          const {nodes,cases} = JSON.parse(require('node:fs').readFileSync(0,'utf8'));
          console.log(JSON.stringify(cases.map(ids=>E.common(nodes,ids))));
        """
        result = subprocess.run(["node", "-e", script], cwd=ROOT, check=True,
                                input=json.dumps({"nodes": nodes, "cases": cases}),
                                encoding="utf-8", capture_output=True)
        for ids, expected in zip(cases, json.loads(result.stdout), strict=True):
            with self.subTest(ids=ids):
                self.assertEqual(atlas.common(nodes, ids), expected)
        self.assertIn("No shared reference", run("connect", "hip", "foot"))
        self.assertNotIn("stressinjury [Pattern]", run("connect", "shin", "foot"))
        self.assertIn("distinct", run("connect", "knee", "knee", expect_ok=False))

    def test_one_review_does_not_redate_other_chapters(self):
        with tempfile.TemporaryDirectory() as d:
            project = Path(d)
            run("seed", project)
            html = project / "pain-atlas/index.html"

            def bundle():
                raw = html.read_text(encoding="utf-8").split('<script id="data" type="application/json">')[1]
                return json.loads(raw.split("</script>")[0])

            before = bundle()["chapters"]
            chapter = project / "wiki/anatomy/roots.md"
            original = chapter.read_text(encoding="utf-8")
            old = "> Updated: " + before["roots"]["reviewed"]
            chapter.write_text(original.replace(old, "> Updated: 2030-03-10"), encoding="utf-8")
            self.assertIn("Stale", run("--project", project, "check", expect_ok=False))
            run("--project", project, "build")
            self.assertIn("Reviewed 2030-03-10 · wiki/anatomy/roots.md", run("--project", project, "check"))
            after = bundle()
            self.assertNotIn("reviewed", after)
            self.assertEqual(set(after["chapters"]), {*atlas.GROUPS, "safety"})
            self.assertEqual(after["nodes"]["l5"]["chapter"], "roots")
            before["roots"]["reviewed"] = "2030-03-10"
            self.assertEqual(after["chapters"], before)
            self.assertIn("2030-03-10", run("--project", project, "show", "l5"))
            self.assertNotIn("2030-03-10", run("--project", project, "show", "foot"))
            valid = html.read_bytes()
            for bad in ["", "> Updated: 2026-02-29", old + "\n" + old]:
                chapter.write_text(original.replace(old, bad), encoding="utf-8")
                self.assertIn("roots.md", run("--project", project, "build", expect_ok=False))
                self.assertEqual(html.read_bytes(), valid)

    def test_seed_preserves_existing_work_and_changes_flow_to_html(self):
        with tempfile.TemporaryDirectory() as d:
            project = Path(d)
            index = project / "wiki/index.md"
            index.parent.mkdir()
            index.write_text("# Existing project", encoding="utf-8")
            run("seed", project)
            self.assertEqual(index.read_text(encoding="utf-8"), "# Existing project")
            self.assertIn("Seeded 0 files", run("seed", project))
            self.assertFalse((project / ".git").exists())
            chapter = project / "wiki/anatomy/regions.md"
            old = chapter.read_text(encoding="utf-8")
            new = old.replace("Describe movement", "Synthetic edit. Describe movement", 1)
            self.assertNotEqual(old, new)
            chapter.write_text(new, encoding="utf-8")
            self.assertIn("Stale", run("--project", project, "check", expect_ok=False))
            run("--project", project, "build")
            run("--project", project, "check")
            self.assertIn("Synthetic edit", (project / "pain-atlas/index.html").read_text(encoding="utf-8"))
            self.assertIn("no changes made", run("seed", project, expect_ok=False))
            self.assertEqual(chapter.read_text(encoding="utf-8"), new)
            for before, after in [("bones.md#cranium", "bones.md#unknown"),
                                  ("https://", "https://example.invalid/")]:
                chapter.write_text(old.replace(before, after, 1), encoding="utf-8")
                run("--project", project, "build", expect_ok=False)
                self.assertIn("Synthetic edit", (project / "pain-atlas/index.html").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
