---
name: digitalocean-doctl
description: Inspect, troubleshoot, and manage DigitalOcean resources with the doctl CLI, including DNS, Droplets, App Platform, databases, Kubernetes, and registries. Use for DigitalOcean operations or explicit doctl requests; prefer existing CLI authentication before browser login.
---

# DigitalOcean with doctl

Use `doctl` as the preferred interface for DigitalOcean work. Interpret “DocCTL” as `doctl` in this context. Apply this skill across projects without assuming a particular account, domain, region, or resource.

## Establish access and target

- Check `command -v doctl` and `doctl version`. If not on PATH, check a conventional installation location for the current OS before concluding it is absent.
- Inspect `doctl auth list` for existing contexts. Verify access with a narrowly scoped read, such as `doctl account get --format Team,Status` and the requested resource's list/get command.
- Use an existing authenticated context. Prefer per-command `--context <name>` over changing the global default. Resolve an ambiguous account or resource before making changes; do not select the first matching resource blindly.
- Do not ask for a browser login or new API token until existing CLI access has been checked. Distinguish missing authentication, insufficient permissions, sandbox/network restrictions, and missing resources. Request execution escalation when needed rather than treating a network restriction as invalid credentials.
- Never print configuration files, tokens, environment secrets, or credential-bearing command output. Avoid `--trace`, verbose HTTP logs, and tokens in command arguments. If authentication setup is actually needed, guide the user through interactive `doctl auth init` without requesting a token in chat.
- If the CLI is missing, use an appropriate supported installation route within the user's authorization. Do not install or update it unnecessarily.

## Discover commands, then act

Use the installed command's `--help` to verify syntax and flags instead of relying on remembered examples. Start with the relevant command family:

| Task | Discovery entry point |
| --- | --- |
| DNS zones and records | `doctl compute domain --help` |
| Droplets and actions | `doctl compute droplet --help` |
| Firewalls, volumes, snapshots | `doctl compute --help` |
| App Platform apps, deployments, logs | `doctl apps --help` |
| Managed databases | `doctl databases --help` |
| Kubernetes | `doctl kubernetes --help` |
| Container registry | `doctl registry --help` |

Prefer JSON output for parsing where supported. Restrict displayed fields to what the task needs. A successful API call is not always a finished operation: use returned resource or deployment IDs to inspect its actual state.

Read current state before changing it. Reuse existing matching resources; update only the requested fields. Execute authorized, routine steps without repeating permission questions. This skill does not authorize unrelated changes, destructive actions, new paid resources, or broader access. Resolve consequential ambiguities about target, cost, downtime, or data loss before proceeding.

After an uncertain timeout or error on a mutation, read state before retrying to avoid duplicate resources. Stop repeated retries when the same failure has no new diagnosis or recovery evidence.

## DNS and custom domains

1. Confirm the authoritative DNS provider and list existing records. DigitalOcean hosting does not imply DigitalOcean DNS authority.
2. Obtain exact routing and validation values from the destination service. Do not invent verification tokens or reuse values from another domain.
3. Compare records by type, name and data. Leave matching records in place. Inspect conflicting records before replacing them; preserve unrelated mail, apex, wildcard and subdomain records.
4. For a subdomain, use the zone-relative name where the installed CLI expects it. Verify the final fully qualified name and returned data after creation. Check `doctl compute domain records create --help` and `update --help` for exact syntax.
5. Verify authoritative DNS and, when relevant, public resolver propagation. Refresh the destination service's domain verification using its own tool. Distinguish records saved, DNS propagated, ownership verified, certificate active, and HTTPS working.
6. Use bounded polling with progress updates for pending activation. If a provider delay remains, state exactly what is pending; do not claim the custom domain is live or promise background monitoring.

Changing a domain does not itself authorize changing the site's audience. Preserve access restrictions unless the user requests otherwise. Use the destination hosting service for its deployments and domain bindings; use `doctl` for the DigitalOcean portion.

## Verify and report

For deployments, inspect the resulting deployment and relevant health or logs. For configuration changes, read back the affected resource. For DNS, verify the requested hostname. Never bypass TLS validation to present a failed certificate as success.

Report the result concisely, including the usable URL or resource identifier and any remaining limitation. Do not expose account details or operational logs unnecessarily.

Use a connector, direct official API, or browser only for capabilities the CLI does not support or when the user requests that interface. Explain the specific limitation before switching. Consult current official DigitalOcean documentation when installed help is insufficient; do not substitute guessed commands.
