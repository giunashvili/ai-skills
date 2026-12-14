---
name: vision
description: Make interactive diagrams from code, schemas, diffs, or a written description. Use for model relationships, database ER diagrams with foreign keys, architecture and dependency maps, workflows, and API route reviews. Produces one standalone offline HTML canvas.
---

# Vision

Choose the diagram that answers the user's question. Return a single HTML file using Vision's dark canvas, connected cards, pan, zoom, and inspectable details. A visualization can describe the current system, a proposed design, or a specific change. A pull request is only needed when the question concerns one.

## Choose a view

| Request | View | What to connect |
| --- | --- | --- |
| How do these models relate? | `models` | Named models and their declared relationships. Label the role and verified multiplicity. |
| How are these tables connected? | `database` | Tables and columns. Draw each foreign key from the referencing table to its referenced table. |
| How does this process work? | `flow` | Steps, states, branches, and outcomes. Label transitions with the action or condition. |
| What depends on what? | `relationships` | Components, concepts, people, or systems. Use a verb on each directed connection. |
| What changed in these API routes? | Route review | Application → changed route → verified controller/action. Use the route manifest below. |

When asked for both models and the database, provide **Models** and **Database** views in the same HTML. Use one view for a single question. Give each entity a stable ID within its view and reuse it for all its connections, including cycles, self-references, and different roles between the same entities.

## Ground the diagram

- Start with the requested scope. For “the models I added,” use the identified files or comparison and include existing neighbors needed to explain them. For a conceptual diagram, use the user's description and identify proposed or assumed relationships in the details.
- For models, read the relationship declarations, target types, custom keys, inverse roles, pivot models, and polymorphic mappings as applicable. For example, `hasMany` can establish an ORM relationship even when the database has no matching constraint.
- For database structure, use the available schema dump, authorized catalog metadata, or migrations in their effective order. Account for later alterations, drops, renames, and composite keys. Record the schema source and any meaningful omissions in `scopeNote`. Column names alone do not prove foreign keys.
- For enum columns, record the exact database labels in declaration order, including case, punctuation, and spaces. Resolve named types and later enum alterations from the available schema sources. Keep SQL nullability in `nullable`. Application constants, sample rows, and comments alone do not establish a database enum. If only the type name is known, keep it and omit the list.
- Include an illustrative example record for each database table with known columns. Use synthetic values matching its types, allowed enum labels, and nullability. Coordinate related example IDs so foreign keys refer to the sample parent row, including composite keys. Cover the displayed columns and keep partial records clear when the diagram shows selected columns. These examples explain the schema and do not require querying stored records.
- Show evidence for FK columns and references in matching order. Record nullability, uniqueness, and ON DELETE/UPDATE actions when known. A nullable FK permits an absent parent. A unique FK limits the number of referencing rows for non-null keys. Render a join table and its two constraints on the database view even if the model view shows a direct many-to-many relationship.
- Connect only what the evidence supports. Include concise source references on entities and edges. Distinguish schema inferred from migrations from an inspected live database. For workflows and architecture, cite the provided spec or call site where appropriate.

## Graph manifest

Create a temporary UTF-8 JSON object with a `title` and a nonempty `views` array. Optional report strings are `application`, `summary`, and `scopeNote`. Each view requires a unique `id`, a display `title`, its `type` from the table, and arrays of `nodes` and `edges`.

- A node requires a unique `id` and a `label`. Optional keys are `kind`, `summary`, `evidence` (an array of source-reference strings), and `fields`. Each field requires a `name`, with optional `type`, `keys` (a list containing `PK`, `FK`, or `UQ`), and boolean `nullable`. For a composite constraint, identify its full column set in the relationship or table details so an individual key marker is understood in context.
- Add `enumValues` to an enum field as a nonempty array of distinct strings. Keep the database type in `type` (for example, `ENUM` or a named type such as `booking_state`). Hover, focus, or tap the field to see the values. Cite the enum declaration in the table’s evidence. For dialect-specific escaping, provide the decoded labels explicitly.
- Database nodes accept `exampleRecord`, an object mapping displayed column names to JSON values. Table details show it under **Example record** with an illustrative-sample label. Use numbers, booleans, strings, arrays or objects for JSON columns, and `null` where allowed. Preserve large integer IDs and exact decimals as strings when necessary for precision.
- An edge requires `from`, `to` (node IDs), and a `label`. Optional keys are `cardinality` (text, read from source to target), `evidence` (an array of source-reference strings), `columns`, `references`, `onDelete`, and `onUpdate`. The two column arrays are ordered pairs of field names from the source and target. Parallel FKs such as billing and shipping each get their own labeled edge.

```json
{
  "title": "Booking ownership",
  "views": [{
    "id": "schema", "title": "Database", "type": "database",
    "nodes": [
      {"id": "bookings", "label": "bookings", "fields": [
        {"name": "customer_id", "type": "bigint", "keys": ["FK"], "nullable": false},
        {"name": "state", "type": "booking_state", "enumValues": ["pending", "confirmed", "cancelled"]}
      ], "exampleRecord": {"customer_id": 42, "state": "confirmed"}},
      {"id": "customers", "label": "customers", "fields": [
        {"name": "id", "type": "bigint", "keys": ["PK"], "nullable": false}
      ], "exampleRecord": {"id": 42}}
    ],
    "edges": [{
      "from": "bookings", "to": "customers", "label": "customer",
      "cardinality": "many → one", "columns": ["customer_id"], "references": ["id"]
    }]
  }]
}
```

## API route reviews

For a requested diff, inspect the full changed-file list and compare the reviewed head to the merge base when available. Resolve registrations, mount prefixes, and controller bindings on the appropriate side. Include changes to a route's observable behavior even when its registration is untouched. Show one card per changed endpoint. Leave inline handlers as leaf routes. For a moved binding, identify the previous handler in Before. Use the base binding for a removed route.

Use the route manifest in place of `views`: required `application`, `title`, and `routes`. Use the configured application name, the repository name, or finally “Application”. Optional report metadata are `repository`, `base`, `head`, `summary`, and `scopeNote`. Each route requires a method/path `label` and `status` of `added`, `modified`, `removed`, or `renamed`. Optional route fields are `previous`, `summary`, `before`, `after`, `evidence` (an array of source-reference strings), and `controller`. A controller requires a `label` and may include `method`, `status`, and the same `evidence` array. A verified rename is one route with its former path in `previous`. A comparison with no changed routes uses an empty `routes` array.

## Render and deliver

Run the bundled renderer with Python 3 from any directory. Replace `<skill-dir>` with the directory containing this SKILL.md.

```sh
python3 "<skill-dir>/scripts/render.py" "/path/to/manifest.json" "/path/to/vision.html"
```

Verify representative connections, endpoint direction, and the output in each requested view. Return a link to the single HTML file at the user's chosen location or an accessible artifact path. Mention any source limitation that affects how to interpret the diagram.
