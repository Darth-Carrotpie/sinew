"""Read the Sinew body wiki, check its links, and build the offline journal."""
from pathlib import Path
from datetime import date
import argparse
import json
import re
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


def load(root=ROOT):
    data = {"sources": {}, "nodes": {}, "reviewed": ""}
    entries = data["nodes"]
    landmarks = read(ASSETS / "landmarks.json")
    files = set(CHAPTERS)
    destinations = {}
    for path in CHAPTERS:
        text = (root / path).read_text(encoding="utf-8")
        allowed = chapter_sources(text, root, data["sources"], files)
        updated = re.search(r"^> Updated: (.+)$", text, re.M)
        require(updated, f"Missing date in {path}")
        data["reviewed"] = max(data["reviewed"], date.fromisoformat(updated.group(1)).isoformat())
        if path.stem == "safety":
            data["safety"] = read_safety(text, allowed)
            continue
        chunks = ANCHOR.split(text)
        require(len(chunks) > 1 and len(chunks) == 1 + 3 * text.count("\n### "), f"Check anchors in {path}")
        for key, name, body in zip(chunks[1::3], chunks[2::3], chunks[3::3]):
            require(key not in entries, f"Repeated ID {key}")
            parts = body.strip().split("\n\n")
            node = entries[key] = {"id": key, "name": name, "type": GROUPS[path.stem], "incoming": []}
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
    paths = {kind: g for g, kind in GROUPS.items()}
    for key, node in entries.items():
        seen = set()
        for (caption, url), target in zip(destinations[key], node["links"]):
            require(target in entries and target != key and target not in seen, f"Invalid link {key} -> {url}")
            seen.add(target)
            other = entries[target]
            require(caption == other["name"] and url == f"{paths[other['type']]}.md#{target}",
                    f"Wrong destination or label for {key} -> {url}")
            other["incoming"].append(key)
    require(set(landmarks) == {k for k, n in entries.items() if n["type"] == "Region"}, "Unknown map region")
    for item in [*entries.values(), *(it for g in data["safety"] for it in g["items"])]:
        require(item["sources"], "Uncited item")
    return data, files


def compile_html(data):
    html = (ASSETS / "layout.html").read_text(encoding="utf-8")
    bundle = dict(data, body=read(ASSETS / "body.json"))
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
    parser.add_argument("--project", type=Path, help="Read an existing project wiki instead of the plugin's wiki")
    parser.add_argument("command", choices=["build", "check", "find", "show", "connect", "seed"])
    parser.add_argument("terms", nargs="*")
    args = parser.parse_args()
    root = args.project.resolve() if args.project else ROOT
    data, files = load(root)
    entries = data["nodes"]
    if args.command in ("build", "check", "seed"):
        out = root / APP
        html = compile_html(data)
        if args.command == "seed":
            if args.project or len(args.terms) != 1:
                parser.error("Use seed TARGET to initialise a project with the bundled wiki.")
            seed(Path(args.terms[0]).resolve(), files, html)
            return
        if args.command == "build":
            require(out.resolve() == out, f"Unexpected link at {out}")
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(html, encoding="utf-8", newline="\n")
        elif out.read_text(encoding="utf-8") != html:
            sys.exit("Stale pain-atlas/index.html. Run atlas.py build.")
        print(f"{len(entries)} entries, {len(data['sources'])} sources, {sum(len(e['links']) for e in entries.values())} directed links.")
        return
    if not args.terms:
        parser.error("Supply search terms or IDs.")
    if args.command == "find":
        words = [fold(w) for w in " ".join(args.terms).split()]
        keys = [k for k, e in entries.items() if all(w in fold(" ".join([k, e["name"], e["summary"], *e.get("aliases", [])])) for w in words)]
    else:
        keys = args.terms
        if set(keys) - entries.keys():
            parser.error("Use exact entry IDs from find.")
        if args.command == "connect":
            if len(keys) < 2:
                parser.error("Supply two or more IDs.")
            keys = sorted(set.intersection(*(set(entries[k]["links"] + entries[k]["incoming"]) for k in keys)))
            print("Shared references only. These do not identify a cause.")
    for key in keys:
        e = entries[key]
        print(f"{key} [{e['type']}] {e['name']}")
        if args.command != "find":
            print(e["summary"])
            print("Related", ", ".join(sorted(set(e["links"] + e["incoming"]))))
            for src in e["sources"]:
                print(data["sources"][src]["url"])
    if not keys:
        print("No matching entries.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError) as error:
        sys.exit(str(error))
