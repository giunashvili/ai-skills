# Terse: short, straight answers

**Terse** makes the AI answer first and skip filler. No long intros, no recaps, no "let me know if you need anything else."

| Without Terse | With Terse |
|---|---|
| "Great question! There are a few ways to think about this. First, it's worth noting that..." | "Use option B. It's faster and cheaper." |

Pick your app below. Setup takes about 2 minutes.

---

## Claude (claude.ai or the Claude desktop app)

1. **Download the skill file:** open [`terse.zip`](../../dist/terse.zip) and click the **Download** button (↓) at the top right.
   Don't unzip it.
2. Open Claude and go to **Settings → Capabilities**.
3. Find **Skills** and click **Upload skill**.
   - Don't see Skills? Turn on **Code execution and file creation** on the same page, then look again.
4. Choose the `terse.zip` file you downloaded.
5. Make sure the **terse** switch is **on**.

**To use it:** start a message with "be terse", "short answer" or "tl;dr". Claude also uses it on its own when you ask for brief replies.

**To remove it:** Settings → Capabilities → Skills → switch **terse** off or delete it.

---

## ChatGPT

ChatGPT doesn't take skill files, but you can paste the same rules into it.

1. Open ChatGPT and click your **name or picture** (bottom left) → **Personalization** → **Custom instructions**.
2. Paste this into the box that asks **how ChatGPT should respond** (labeled "What traits should ChatGPT have?" in some versions):

   ```
   Give the shortest accurate answer.
   - Answer first. No preamble, recap, or closing offer.
   - Cut filler words and unrequested background.
   - Present any listable answer as a bullet list.
   - Keep code, commands, paths, and critical warnings intact.
   - If my question is ambiguous, ask one short question.
   - Accuracy beats brevity.
   ```
3. Click **Save**. It applies to new chats.

**Only want it sometimes?** Skip the steps above. Paste the text at the start of a chat and say "follow these rules for this chat."

**To remove it:** go back to Custom instructions and delete the text.

---

## Claude Code or Codex (developers)

See the [main README](../../README.md). You run one command: `./install.sh terse`.

---

### Troubleshooting

- **The download link says "404" or "Not found":** you need access to this repository. Ask the person who shared it.
- **Claude says the upload failed:** upload the `.zip` exactly as downloaded. Don't unzip it and re-zip it.
- **Answers are still long:** say "be terse" at the start of your message.
