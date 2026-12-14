# ai-skills

Skills that teach Claude or ChatGPT how to do a specific job.

## Skills

| Skill | What it does | Works in |
|---|---|---|
| **terse** | Short, direct answers | Claude, ChatGPT |
| **socratic-tutor** | Teaches you a topic step by step, with quizzes | Claude, ChatGPT |
| **grill-me** | Questions your plan or idea until it holds up | Claude, ChatGPT, Codex |
| **inbox** | Gmail commands: `walk` (one by one) and `sum` (quick table) | Claude, ChatGPT, Codex (needs Gmail connected) |
| **vision** | Turns code or a description into an interactive diagram | Claude |
| **digitalocean-doctl** | Manages DigitalOcean servers | Claude Code, Codex |
| **create-hotfix-branch** | Creates a git hotfix branch | Claude Code, Codex |

## Add to Claude (app or claude.ai)

1. Download a skill: [terse](https://github.com/giunashvili/ai-skills/raw/main/dist/terse.zip) · [socratic-tutor](https://github.com/giunashvili/ai-skills/raw/main/dist/socratic-tutor.zip) · [inbox](https://github.com/giunashvili/ai-skills/raw/main/dist/inbox.zip) · [grill-me](https://github.com/giunashvili/ai-skills/raw/main/dist/grilling.zip) · [vision](https://github.com/giunashvili/ai-skills/raw/main/dist/vision.zip). Don't unzip it.
2. In Claude, go to **Settings → Capabilities → Skills → Upload skill** and pick the `.zip` file.
3. Make sure the skill's switch is **on**.

Don't see Skills? Turn on **Code execution and file creation** on the same page first.

## Add to ChatGPT

1. Open the skill's text: [terse](https://github.com/giunashvili/ai-skills/raw/main/skills/terse/SKILL.md) · [socratic-tutor](https://github.com/giunashvili/ai-skills/raw/main/skills/socratic-tutor/SKILL.md) · [inbox](https://github.com/giunashvili/ai-skills/raw/main/skills/inbox/SKILL.md) · [grill-me](https://github.com/giunashvili/ai-skills/raw/main/skills/grilling/SKILL.md). Save the page as a file (**Cmd+S** on a Mac, **Ctrl+S** on Windows).
2. In ChatGPT, create a **Project**, open its settings and add the saved file under **Files**.
3. Chat inside that project. ChatGPT follows the skill there.

For a single chat, attach the file to your message and add: "Follow this skill."

## Add to Claude Code / Codex (developers)

```bash
git clone https://github.com/giunashvili/ai-skills.git ~/Projects/ai-skills
~/Projects/ai-skills/install.sh
```

This adds every skill to both tools. Run `git pull` to update; the skills are linked, so you don't need to reinstall.

In Claude Code you can install it as a plugin instead:
```
/plugin marketplace add giunashvili/ai-skills
/plugin install ai-skills@ai-skills
```
