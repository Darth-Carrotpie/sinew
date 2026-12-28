"""Sinew repository, wiki and publication checks. No external packages or network."""
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skills/sinew/scripts/atlas.py"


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
