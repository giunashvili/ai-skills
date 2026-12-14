# ai-skills

Agent skills for **Claude Code** and **Codex**, all in one place. Each skill is a folder with a `SKILL.md` file in the open Agent Skills format.

```
skills/<name>/SKILL.md        # name + description frontmatter, instructions
skills/<name>/references/     # optional extra docs, loaded on demand
skills/<name>/scripts|assets/ # optional
skills/<name>/agents/openai.yaml  # optional Codex-only metadata
```

## Not technical?

Use the plain-language guide for each skill. It covers the Claude app and ChatGPT:

- [Terse: short, straight answers](skills/terse/README.md)

## Install

### Claude Code + Codex (symlinks, edits go live instantly)

```bash
git clone <repo-url> ~/Projects/ai-skills
~/Projects/ai-skills/install.sh            # all skills
~/Projects/ai-skills/install.sh terse      # just some
```

This links each skill into `~/.claude/skills/` and `~/.codex/skills/`. Run it again after you add a skill.

### Claude Code only (plugin marketplace)

```
/plugin marketplace add <github-user>/ai-skills
/plugin install ai-skills@ai-skills
```

## Adding a skill

1. Create `skills/<name>/SKILL.md`:
   ```markdown
   ---
   name: <name>
   description: What it does and when to use it.
   ---
   Instructions...
   ```
2. Write the instructions so they work in any agent: say "run a shell command", not a specific tool name. Put notes for only one agent in `references/claude.md` or `references/codex.md`.
3. Run `./install.sh <name>`, then bump `version` in `.claude-plugin/plugin.json`.
4. Run `./package.sh <name>` to rebuild `dist/<name>.zip` (the file Claude app users upload). Run it again whenever you change the skill.
