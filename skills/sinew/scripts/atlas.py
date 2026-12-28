"""Explore the Sinew body wiki and work with the offline Pain Atlas journal."""
from pathlib import Path
from datetime import date
import argparse
import json
import re
import subprocess
import sys
import unicodedata

SKILL = Path(__file__).resolve().parents[1]
ROOT = SKILL.parents[1]
ASSETS = SKILL / "assets"
GROUPS = {"regions": "Region", "bones": "Bone", "joints": "Joint", "nerves": "Nerve",
          "roots": "Spinal root", "terms": "Term", "patterns": "Pattern", "assessments": "Assessment"}
APP = Path("pain-atlas/index.html")
CHAPTERS = [Path(f"wiki/anatomy/{name}.md") for name in (*GROUPS, "safety")]
LINK = re.compile(r"\[([^\]\n]+)\]\(([^)\n]+)\)")
ANCHOR = re.compile(r"""^<a id=['"]([a-z][a-z0-9-]*)['"]></a>\n\n### (.+)$""", re.M)


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def require(ok, message):
    if not ok:
        raise ValueError(message)


def links(line, label):
    prefix = f"**{label}** · "
    require(line.startswith(prefix), f"Missing {label} line near {line[:65]}")
    parts = LINK.findall(line)
    rebuilt = prefix + " · ".join(f"[{name}]({to})" for name, to in parts)
    require(parts and line == rebuilt, f"Malformed {label} links in {line[:90]}")
    return parts


def chapter_sources(text, root, sources, files):
    header = re.search(r"^> Raw: (.+)$", text, re.M)
    require(header, "Missing Raw header")
    allowed = {}
    for _, href in LINK.findall(header.group(1)):
        require(re.fullmatch(r"\.\./\.\./raw/anatomy/[\w-]+\.md", href), f"Invalid source path {href}")
        path = Path(href[6:])
        files.add(path)
        doc = (root / path).read_text(encoding="utf-8")
        for key, name, url in re.findall(r"^- \x60([\w-]+)\x60 \[([^\]\n]+)\]\((https://[^)\s]+)\)$", doc, re.M):
            source = {"title": name, "url": url}
            require(sources.setdefault(key, source) == source, f"Conflicting source {key}")
            allowed[name, url] = key
    require(allowed, "No registered sources in Raw links")
    return allowed


def citation_ids(line, allowed):
    result = []
    for item in links(line, "Sources"):
        require(item in allowed, f"Unregistered citation {item}")
        result.append(allowed[item])
    return result


def read_safety(text, allowed):
    groups = []
    for section in re.split(r"^## ", text, flags=re.M)[2:]:
        title, *items = section.strip().split("\n\n")
        group = {"title": title, "items": []}
        for item in items:
            require(item.startswith("- ") and "\n  **Sources**" in item, f"Check safety item {item[:65]}")
            message, refs = item[2:].split("\n  ", 1)
            group["items"].append({"text": message, "sources": citation_ids(refs, allowed)})
        require(group["items"], f"No guidance under {title}")
        groups.append(group)
    require(len(groups) >= 3, "Missing urgency groups")
    return groups


def iso_day(value):
    day = date.fromisoformat(value).isoformat()
    require(value == day, "Use YYYY-MM-DD.")
    return day


def load(root=ROOT):
    data = {"sources": {}, "nodes": {}, "chapters": {}}
    entries = data["nodes"]
    landmarks = read(ASSETS / "landmarks.json")
    files = set(CHAPTERS)
    destinations = {}
    for path in CHAPTERS:
        text = (root / path).read_text(encoding="utf-8")
        allowed = chapter_sources(text, root, data["sources"], files)
        title = re.search(r"^# (.+)$", text, re.M)
        require(title, f"Missing title in {path}")
        dates = re.findall(r"^> Updated: (.*)$", text, re.M)
        require(len(dates) == 1, f"Expected one Updated date in {path}")
        try:
            reviewed = iso_day(dates[0])
        except ValueError:
            raise ValueError(f"Invalid Updated date in {path}. Use YYYY-MM-DD.") from None
        data["chapters"][path.stem] = {"title": title.group(1), "reviewed": reviewed}
        if path.stem == "safety":
            data["safety"] = read_safety(text, allowed)
            continue
        chunks = ANCHOR.split(text)
        require(len(chunks) > 1 and len(chunks) == 1 + 3 * text.count("\n### "), f"Check anchors in {path}")
        for key, name, body in zip(chunks[1::3], chunks[2::3], chunks[3::3]):
            require(key not in entries, f"Repeated ID {key}")
            parts = body.strip().split("\n\n")
            node = entries[key] = {"id": key, "name": name, "type": GROUPS[path.stem],
                                   "chapter": path.stem, "incoming": []}
            if parts[0].startswith("**Search terms** · "):
                node["aliases"] = parts.pop(0).split(" · ")[1:]
            require(len(parts) == 3 and parts[0], f"Check text, links and sources in {key}")
            node["summary"] = parts[0]
            destinations[key] = links(parts[1], "Related")
            node["links"] = [url.split("#")[-1] for _, url in destinations[key]]
            node["sources"] = citation_ids(parts[2], allowed)
            if path.stem == "regions":
                require(key in landmarks, f"Missing map landmark for {key}")
                node.update(landmarks[key])
                for view in ("front", "back", "profile"):
                    point = node.get(view)
                    require((point is None and view != "profile") or
                            (isinstance(point, list) and len(point) == 2 and abs(point[0]) <= 185 and 0 <= point[1] <= 780),
                            f"Invalid {view} landmark for {key}")
                require(node.get("front") or node.get("back"), f"No frontal landmark for {key}")
    for key, node in entries.items():
        seen = set()
        for (caption, url), target in zip(destinations[key], node["links"]):
            require(target in entries and target != key and target not in seen, f"Invalid link {key} -> {url}")
            seen.add(target)
            other = entries[target]
            require(caption == other["name"] and url == f"{other['chapter']}.md#{target}",
                    f"Wrong destination or label for {key} -> {url}")
            other["incoming"].append(key)
    require(set(landmarks) == {k for k, n in entries.items() if n["type"] == "Region"}, "Unknown map region")
    for item in [*entries.values(), *(it for g in data["safety"] for it in g["items"])]:
        require(item["sources"], "Uncited item")
    return data, files


def compile_html(data):
    html = (ASSETS / "layout.html").read_text(encoding="utf-8")
    # Match the exact English source so edited passages fall back to the current wiki.
    # A missing chapter dictionary uses the reader's normal English fallback.
    dictionary = ASSETS / "atlas.lt.json"
    atlas_lt = read(dictionary) if dictionary.exists() else {}
    phrases = {c["title"] for c in data["chapters"].values()}
    for node in data["nodes"].values():
        phrases.update([node["name"], node["summary"], *node.get("aliases", [])])
    for group in data["safety"]:
        phrases.add(group["title"])
        phrases.update(item["text"] for item in group["items"])
    translations = {k: v for k, v in atlas_lt.items() if k in phrases}
    bundle = dict(data, body=read(ASSETS / "body.json"), lt=read(ASSETS / "ui.lt.json"), atlasLt=translations)
    for name in ("style.css", "engine.js", "app.js", "atlas-data"):
        marker = "{{" + name + "}}"
        if html.count(marker) != 1:
            raise ValueError(f"Missing or duplicate placeholder {marker}")
        if name == "atlas-data":
            content = json.dumps(bundle, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
        else:
            content = (ASSETS / name).read_text(encoding="utf-8")
        html = html.replace(marker, content)
    # The offline journal can be shared as a single file outside the repository.
    notice = (ROOT / "LICENSE").read_text(encoding="utf-8").strip()
    return html.rstrip() + "\n<!--\n" + notice + "\n-->\n"


def fold(value):
    return "".join(c for c in unicodedata.normalize("NFKD", value.casefold()) if c.isalnum())


def common(entries, keys):
    """Match Pain Atlas in both direction and order. Backlinks are for browsing."""
    ids = list(dict.fromkeys(keys))
    if len(ids) < 2:
        return []
    return [k for k in entries[ids[0]]["links"] if all(k in entries[i]["links"] for i in ids[1:])]


def journal(entries, args):
    regions = {k: e for k, e in entries.items() if e["type"] == "Region"}
    require(args.region is None or args.region in regions, "Use a region ID from find.")
    require(not (args.start and args.end and args.start > args.end), "Start date must be on or before end date.")
    request = {"file": str(args.backup), "nodes": regions, "json": args.json,
               "filters": {"from": args.start, "to": args.end, "region": args.region, "side": args.side}}
    # Use the same offline validator and filters as the journal. Only this command needs Node.
    try:
        result = subprocess.run(["node", str(SKILL / "scripts/journal.cjs")],
                                input=json.dumps(request).encode("utf-8"))
    except FileNotFoundError:
        sys.exit("Install Node.js 18+ to analyse a journal backup.")
    if result.returncode:
        sys.exit(result.returncode)


def seed(target, files, html):
    """Create missing deliverables. Refuse all changes if a chapter was modified."""
    content = {p: (ROOT / p).read_text(encoding="utf-8") for p in sorted(files)}
    guide = APP.with_name("README.md")
    content[guide] = (ROOT / guide).read_text(encoding="utf-8")
    for path in (Path("wiki/index.md"), Path("wiki/log.md")):
        if not (target / path).exists():
            content[path] = (ROOT / path).read_text(encoding="utf-8")
    content[APP] = html
    pending = []
    for rel, text in content.items():
        out = target / rel
        require(out.resolve() == out, f"Unexpected link at {out}")
        if out.exists():
            require(out.read_text(encoding="utf-8") == text, f"Existing file differs, no changes made: {out}")
        else:
            pending.append((out, text))
    for out, text in pending:
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.open("x", encoding="utf-8", newline="\n") as f:
            f.write(text)
    print(f"Seeded {len(pending)} files in {target}. Existing files were kept.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", type=Path, help="Use a project wiki instead of the plugin's wiki")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("build", help="Write the offline HTML from the chapters")
    commands.add_parser("check", help="Check citations, review dates, links and HTML without writing")
    setup = commands.add_parser("seed", help="Initialise a project with the bundled wiki")
    setup.add_argument("target", type=Path)
    for name, description in (("find", "Search names, keywords and descriptions"),
                              ("show", "Show entries with their sources"),
                              ("connect", "Find direct links shared by distinct entries")):
        lookup = commands.add_parser(name, help=description)
        lookup.add_argument("terms", nargs="+", metavar="TERM" if name == "find" else "ID")
    report = commands.add_parser("journal", help="Summarise one selected JSON backup locally (Node.js 18+)",
                                 description="Print a visit summary without IDs, coordinates or free text.")
    report.add_argument("backup", type=Path, help="Pain Atlas version 1 or 2 JSON file")
    report.add_argument("--from", dest="start", type=iso_day, metavar="YYYY-MM-DD", help="First local day, inclusive")
    report.add_argument("--to", dest="end", type=iso_day, metavar="YYYY-MM-DD", help="Last local day, inclusive")
    report.add_argument("--region", metavar="ID", help="Region ID from find")
    report.add_argument("--side", type=str.capitalize, choices=["Left", "Right", "Centre"], help="Patient side")
    report.add_argument("--json", action="store_true", help="Print structured results")
    # Existing scripts may place the project option after the command or its arguments.
    for subparser in commands.choices.values():
        subparser.add_argument("--project", type=Path, default=argparse.SUPPRESS, help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.command == "seed" and args.project:
        parser.error("Use seed TARGET to initialise a project with the bundled wiki.")
    root = args.project.resolve() if args.project else ROOT
    data, files = load(root)
    entries = data["nodes"]
    if args.command == "journal":
        journal(entries, args)
        return
    if args.command in ("build", "check", "seed"):
        out = root / APP
        html = compile_html(data)
        if args.command == "seed":
            seed(args.target.resolve(), files, html)
            return
        if args.command == "build":
            require(out.resolve() == out, f"Unexpected link at {out}")
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(html, encoding="utf-8", newline="\n")
        else:
            if out.read_text(encoding="utf-8") != html:
                sys.exit("Stale pain-atlas/index.html. Rebuild with the same project selection.")
            for name, chapter in data["chapters"].items():
                print(f"Reviewed {chapter['reviewed']} · wiki/anatomy/{name}.md")
        print(f"{len(entries)} entries, {len(data['sources'])} sources, {sum(len(e['links']) for e in entries.values())} directed links.")
        return
    if args.command == "find":
        words = [fold(w) for w in " ".join(args.terms).split()]
        keys = [k for k, e in entries.items() if all(w in fold(" ".join([k, e["name"], e["summary"], *e.get("aliases", [])])) for w in words)]
    else:
        keys = args.terms
        if set(keys) - entries.keys():
            parser.error("Use exact entry IDs from find.")
        if args.command == "connect":
            if len(set(keys)) < 2:
                parser.error("Supply at least two distinct IDs.")
            keys = common(entries, keys)
            print("Shared direct references only. These do not identify a cause.")
            if not keys:
                print("No shared reference in this edition. This cannot exclude a connection.")
                return
    for key in keys:
        e = entries[key]
        print(f"{key} [{e['type']}] {e['name']}")
        if args.command != "find":
            chapter = e["chapter"]
            print(f"wiki/anatomy/{chapter}.md#{key} · Chapter reviewed {data['chapters'][chapter]['reviewed']}")
            print(e["summary"])
            print("Related", ", ".join(e["links"]))
            if e["incoming"]:
                print("Linked from", ", ".join(e["incoming"]))
            for src in e["sources"]:
                print(data["sources"][src]["url"])
    if not keys:
        print("No matching entries.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError) as error:
        sys.exit(str(error))
