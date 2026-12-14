#!/usr/bin/env python3

import argparse
import json
import os
import re
import sys
import tempfile
from contextlib import nullcontext
from pathlib import Path


ASSETS = Path(__file__).resolve().parents[1] / "assets"
ROUTE_STATUSES = {"added", "modified", "removed", "renamed"}
STATUSES = ROUTE_STATUSES | {"context"}
METADATA = ("repository", "base", "head", "summary", "scopeNote")
DETAIL_TEXT = ("summary", "before", "after")
VIEW_TYPES = {"models", "database", "flow", "relationships"}
FIELD_KEYS = {"PK", "FK", "UQ"}
SQL_ENUM_LABEL = r"'(?:''|[^'\\])*'"
INLINE_ENUM = re.compile(
    rf"\s*enum\s*\(\s*(?P<labels>{SQL_ENUM_LABEL}(?:\s*,\s*{SQL_ENUM_LABEL})*)\s*\)\s*",
    re.IGNORECASE | re.ASCII,
)
RAW_TEXT_ESCAPES = str.maketrans({
    "<": r"\u003c",
    ">": r"\u003e",
    "&": r"\u0026",
    "\u2028": r"\u2028",
    "\u2029": r"\u2029",
})


def validate_fields(value, location, required_text, optional_text, arrays, objects=(),
                    required_arrays=(), booleans=()):
    if not isinstance(value, dict):
        raise ValueError(f"{location} must be an object")

    unknown = value.keys() - set(required_text + optional_text + arrays + objects + required_arrays + booleans)
    if unknown:
        raise ValueError(f"{location} has an unknown field {sorted(unknown)[0]!r}")

    for name in required_text:
        if not isinstance(value.get(name), str) or not value[name].strip():
            raise ValueError(f"{location}.{name} must be a nonempty string")
    for name in optional_text:
        if name in value and not isinstance(value[name], str):
            raise ValueError(f"{location}.{name} must be a string")
    for name in required_arrays:
        if name not in value:
            raise ValueError(f"{location}.{name} is required")
    for name in arrays + required_arrays:
        if name in value and not isinstance(value[name], list):
            raise ValueError(f"{location}.{name} must be an array")
    for name in booleans:
        if name in value and not isinstance(value[name], bool):
            raise ValueError(f"{location}.{name} must be true or false")
    for index, evidence in enumerate(value.get("evidence", [])):
        if not isinstance(evidence, str):
            raise ValueError(f"{location}.evidence[{index}] must be a string")


def validate_status(node, location, statuses):
    if "status" in node and node["status"] not in statuses:
        allowed = ", ".join(sorted(statuses))
        raise ValueError(f"{location}.status must be one of {allowed}")


def legacy_routes(node, location, is_file=False):
    required = ("path", "status") if is_file else ("kind", "label", "status")
    optional = DETAIL_TEXT + (("previousPath",) if is_file else ())
    validate_fields(node, location, required, optional, ("evidence", "children"))
    validate_status(node, location, STATUSES)

    nested = []
    for index, child in enumerate(node.get("children", [])):
        nested.extend(legacy_routes(child, f"{location}.children[{index}]"))
    if node.get("kind", "").casefold() != "route" or node["status"] == "context":
        return nested

    route = {key: node[key] for key in ("label", "status", *DETAIL_TEXT, "evidence") if key in node}
    controllers = [
        child for child in node.get("children", []) if child["kind"].casefold() == "controller"
    ]
    if len(controllers) == 1:
        controller = controllers[0]
        route["controller"] = {
            key: controller[key] for key in ("label", "status", "evidence") if key in controller
        }
    return [route, *nested]


def convert_legacy_report(report):
    validate_fields(report, "report", ("title",), METADATA + ("application",), ("files",))
    seen = set()
    routes = []
    for index, file in enumerate(report["files"]):
        location = f"report.files[{index}]"
        routes.extend(legacy_routes(file, location, is_file=True))
        if file["path"] in seen:
            raise ValueError(f"{location}.path duplicates {file['path']!r}")
        seen.add(file["path"])
    converted = {key: value for key, value in report.items() if key != "files"}
    converted["application"] = report.get("application") or report.get("repository") or "Application"
    converted["routes"] = routes
    return converted


def validate_string_list(items, location):
    for index, item in enumerate(items):
        if not isinstance(item, str) or not item.strip():
            raise ValueError(f"{location}[{index}] must be a nonempty string")
    if len(items) != len(set(items)):
        raise ValueError(f"{location} contains duplicate entries")


def prepare_enum(field, location, database):
    declaration = INLINE_ENUM.fullmatch(field.get("type", "")) if database else None
    if declaration:
        labels = [item[1:-1].replace("''", "'") for item in re.findall(SQL_ENUM_LABEL, declaration["labels"])]
        if "enumValues" in field and field["enumValues"] != labels:
            raise ValueError(f"{location}.enumValues conflicts with the inline ENUM declaration")
        field.update(type="ENUM", enumValues=labels)
    if "enumValues" in field:
        values = field["enumValues"]
        if not values or not all(isinstance(value, str) for value in values):
            raise ValueError(f"{location}.enumValues must be a nonempty array of strings")
        if len(set(values)) != len(values):
            raise ValueError(f"{location}.enumValues contains duplicate labels")
        if database and not field.get("type"):
            field["type"] = "ENUM"


def validate_record(node, location):
    if "exampleRecord" not in node:
        return
    record = node["exampleRecord"]
    if not isinstance(record, dict) or not record:
        raise ValueError(f"{location}.exampleRecord must be a nonempty object")
    fields = {field["name"]: field for field in node.get("fields", [])}
    for name, value in record.items():
        if name not in fields:
            raise ValueError(f"{location}.exampleRecord has unknown column {name!r}")
        field = fields[name]
        if value is None and field.get("nullable") is False:
            raise ValueError(f"{location}.exampleRecord.{name} cannot be null")
        if value is not None and "enumValues" in field and value not in field["enumValues"]:
            raise ValueError(f"{location}.exampleRecord.{name} must be an allowed enum value")
    json.dumps(record, allow_nan=False)


def graph_fields(node, location, database):
    validate_fields(node, location, ("id", "label"), ("kind", "summary"), ("fields", "evidence"),
                    objects=("exampleRecord",))
    names = set()
    for index, field in enumerate(node.get("fields", [])):
        field_location = f"{location}.fields[{index}]"
        validate_fields(field, field_location, ("name",), ("type",), ("keys", "enumValues"), booleans=("nullable",))
        prepare_enum(field, field_location, database)
        if field["name"] in names:
            raise ValueError(f"{field_location}.name duplicates {field['name']!r}")
        names.add(field["name"])
        keys = field.get("keys", [])
        validate_string_list(keys, f"{field_location}.keys")
        if set(keys) - FIELD_KEYS:
            raise ValueError(f"{field_location}.keys must contain only PK, FK, or UQ")
    validate_record(node, location)
    return names


def validate_edge(edge, location, fields_by_node):
    validate_fields(edge, location, ("from", "to", "label"), ("cardinality", "onDelete", "onUpdate"),
                    ("columns", "references", "evidence"))
    for side in ("from", "to"):
        if edge[side] not in fields_by_node:
            raise ValueError(f"{location}.{side} references unknown node {edge[side]!r}")
    if "columns" not in edge and "references" not in edge:
        return
    if not edge.get("columns") or len(edge["columns"]) != len(edge.get("references", [])):
        raise ValueError(f"{location}.columns and references must have the same nonzero length")
    for key, node in (("columns", edge["from"]), ("references", edge["to"])):
        validate_string_list(edge[key], f"{location}.{key}")
        for field in edge[key]:
            if field not in fields_by_node[node]:
                raise ValueError(f"{location}.{key} references unknown field {field!r} on {node!r}")


def validate_graph(report):
    validate_fields(report, "report", ("title",), ("application", "summary", "scopeNote"), (),
                    required_arrays=("views",))
    if not report["views"]:
        raise ValueError("report.views requires at least one view")
    view_ids = set()
    for index, view in enumerate(report["views"]):
        location = f"report.views[{index}]"
        validate_fields(view, location, ("id", "title", "type"), (), (),
                        required_arrays=("nodes", "edges"))
        if view["id"] in view_ids:
            raise ValueError(f"{location}.id duplicates {view['id']!r}")
        view_ids.add(view["id"])
        if view["type"] not in VIEW_TYPES:
            raise ValueError(f"{location}.type must be one of {', '.join(sorted(VIEW_TYPES))}")
        fields_by_node = {}
        for node_index, node in enumerate(view["nodes"]):
            node_location = f"{location}.nodes[{node_index}]"
            fields = graph_fields(node, node_location, database=view["type"] == "database")
            if node["id"] in fields_by_node:
                raise ValueError(f"{node_location}.id duplicates {node['id']!r}")
            fields_by_node[node["id"]] = fields
        for edge_index, edge in enumerate(view["edges"]):
            validate_edge(edge, f"{location}.edges[{edge_index}]", fields_by_node)


def prepare_report(report):
    if isinstance(report, dict) and "views" in report:
        validate_graph(report)
        return report
    if isinstance(report, dict) and "files" in report:
        report = convert_legacy_report(report)
    validate_fields(report, "report", ("title", "application"), METADATA, ("routes",))
    if "routes" not in report:
        raise ValueError("report.routes is required")

    for index, route in enumerate(report["routes"]):
        location = f"report.routes[{index}]"
        validate_fields(route, location, ("label", "status"), DETAIL_TEXT + ("previous",),
                        ("evidence",), ("controller",))
        validate_status(route, location, ROUTE_STATUSES)
        if "controller" in route:
            controller = route["controller"]
            location += ".controller"
            validate_fields(controller, location, ("label",), ("method", "status"), ("evidence",))
            validate_status(controller, location, STATUSES)
    return report


def unique_object(pairs):
    value = {}
    for key, item in pairs:
        if key in value:
            raise ValueError(f"duplicate JSON key {key!r}")
        value[key] = item
    return value


def render(report, destination):
    report = prepare_report(report)
    template = (ASSETS / "report.html").read_text(encoding="utf-8")
    graph = "views" in report
    scene = "Relationship diagram" if graph else "Pull request change diagram"
    hint = ("Select a diagram item to inspect its details." if graph else
            "Select the application to toggle its routes. Select a route with a controller to toggle "
            "that branch. Choose View changes to compare route behavior.")
    slots = {
        "__VISION_SCENE__": scene,
        "__VISION_HINT__": hint,
        "__VISION_DATA__": json.dumps(report, ensure_ascii=False, separators=(",", ":")).translate(RAW_TEXT_ESCAPES),
        "__VISION_SCRIPT__": (ASSETS / ("graph.js" if graph else "routes.js")).read_text(encoding="utf-8"),
        "__VISION_STYLES__": (ASSETS / "graph.css").read_text(encoding="utf-8") if graph else "",
    }
    for marker in slots:
        if template.count(marker) != 1:
            raise ValueError(f"report.html must contain exactly one {marker} marker")
    html = re.sub("|".join(slots), lambda match: slots[match[0]], template)

    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = tempfile.NamedTemporaryFile(
        mode="w", encoding="utf-8", dir=destination.parent, delete=False
    )
    try:
        with temporary:
            temporary.write(html)
        os.replace(temporary.name, destination)
    finally:
        Path(temporary.name).unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description="Render a Vision diagram as standalone HTML.")
    parser.add_argument("manifest", help="path to a JSON manifest, or - for standard input")
    parser.add_argument("output", type=Path, help="destination HTML file")
    args = parser.parse_args()
    try:
        stream = nullcontext(sys.stdin.buffer) if args.manifest == "-" else open(args.manifest, "rb")
        with stream as source:
            report = json.load(source, object_pairs_hook=unique_object)
        render(report, args.output)
    except (ValueError, OSError, RecursionError) as error:
        parser.exit(1, f"{parser.prog}: {error}\n")


if __name__ == "__main__":
    main()
