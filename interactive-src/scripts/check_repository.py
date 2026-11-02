#!/usr/bin/env python3
import json
import re
import sys
from pathlib import Path


SRC = Path(__file__).resolve().parents[1]
ROOT = SRC.parent


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read_json(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def existing_file(path):
    target = (ROOT / path).resolve()
    require(target.is_relative_to(ROOT), f"Path outside repository: {path}")
    require(target.is_file(), f"Missing file: {path}")


def main():
    registry = read_json("interactive-src/catalog/registry.json")
    proposal = read_json("interactive-src/catalog/taxonomy-proposal.json")
    require(registry["schema_version"] == proposal["schema_version"] == 1,
            "Unsupported schema version")
    items = registry["items"]
    require([i["id"] for i in items] == [f"{i:02}" for i in range(1, 39)],
            "Expected unique, ordered IDs 01–38")
    require(len({i["slug"] for i in items}) == 38, "Duplicate file slugs")
    catalog = (ROOT / registry["source"]).read_text(encoding="utf-8")
    titles = dict(re.findall(r"^\| (\d{2}) \| \*\*(.*?)\*\*", catalog, re.M))
    terms = {}
    for name, taxonomy in proposal["taxonomies"].items():
        slugs = [t["slug"] for t in taxonomy["terms"]]
        require(len(slugs) == len(set(slugs)), f"Duplicate terms: {name}")
        terms[name] = set(slugs)
    states = {"planned", "prototype_review", "existing_theme_review", "rewrite_required", "scenario_ready", "in_progress",
              "review", "ready", "published"}
    for item in items:
        ident = item["id"]
        require(titles.get(ident) == item["title"], f"Catalog title differs: {ident}")
        require(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", item["slug"]),
                f"Invalid slug: {ident}")
        require(item["queue"] in (None, 1, 2, 3), f"Invalid queue: {ident}")
        require(item["status"] in states, f"Invalid status: {ident}")
        require(item["planned_file"] == f"interactives/{item['slug']}/index.html",
                f"Planned file differs from slug: {ident}")
        require(set(item["classification"]) == set(terms), f"Taxonomies differ: {ident}")
        for name, selected in item["classification"].items():
            require(set(selected) <= terms[name], f"Unknown term: {ident}/{name}")
            require(len(selected) == len(set(selected)), f"Repeated term: {ident}/{name}")
            if proposal["taxonomies"][name]["selection"] == "single":
                require(len(selected) == 1, f"Expected one value: {ident}/{name}")
        duration = item["duration"]
        require(0 < duration["min"] <= duration["max"], f"Invalid duration: {ident}")
        if item["age"]:
            require(0 < item["age"]["min"] <= item["age"]["max"], f"Invalid age: {ident}")
        require(item["adult_support"] in {"none", "recommended", "required"},
                f"Invalid adult support: {ident}")
        if item["prototype_file"]:
            existing_file(item["prototype_file"])
        for path in item.get("source_files", []):
            existing_file(path)
        if item["release_file"]:
            require(item["release_file"] == item["planned_file"], f"Invalid release path: {ident}")
            existing_file(item["release_file"])
        if item["status"] in {"ready", "published"}:
            require(item["release_file"], f"Release file required: {ident}")
            existing_file(f"interactive-src/catalog/items/{ident}.json")
        if item["status"] == "published":
            require(item["wordpress_url"], f"Published URL required: {ident}")
    additional = registry.get("additional_existing_items", [])
    all_items = items + additional
    ids = {i["id"] for i in all_items}
    require(len(ids) == len(all_items), "Duplicate ID across catalog and existing items")
    require(len({i["slug"] for i in all_items}) == len(all_items), "Duplicate release slug")
    for item in additional:
        ident = item["id"]
        require(item["status"] in states, f"Invalid status: {ident}")
        require(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", item["slug"]), f"Invalid slug: {ident}")
        require(item["planned_file"] == f"interactives/{item['slug']}/index.html", f"Invalid file: {ident}")
        existing_file(item["prototype_file"])
        if item["release_file"]:
            require(item["release_file"] == item["planned_file"], f"Invalid release path: {ident}")
            existing_file(item["release_file"])
        if item["status"] in {"ready", "published"}:
            require(item["release_file"], f"Release file required: {ident}")
            existing_file(f"interactive-src/catalog/items/{ident}.json")
        if item["status"] == "published":
            require(item["wordpress_url"], f"Published URL required: {ident}")
    start = registry["start_order"]
    require(len(start) == len(set(start)), "Repeated ID in start order")
    require(set(start) == {i["id"] for i in items if i["queue"] == 1},
            "Start order differs from queue 1")
    require(registry["next_id"] in ids, "Unknown next ID")
    references = registry["references"]
    for ref in references:
        if ref["file"]:
            existing_file(ref["file"])
        if ref["catalog_id"]:
            require(ref["catalog_id"] in ids, "Unknown prototype ID")
            item = next(i for i in all_items if i["id"] == ref["catalog_id"])
            require(item["prototype_file"] == ref["file"], "Prototype mapping differs")
    release_order = registry.get("existing_release_order", [])
    require(len(release_order) == len(set(release_order)), "Repeated existing release ID")
    require(set(release_order) == {r["catalog_id"] for r in references}, "Existing release order differs")
    print(f"OK: {len(items)} catalog items + {len(additional)} existing items, {len(references)} references, JSON valid.")
    print("Structure check only; HTML behavior and WordPress are not verified.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        sys.exit(1)
