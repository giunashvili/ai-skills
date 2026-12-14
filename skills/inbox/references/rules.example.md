# Inbox triage rules

Copy this file to `~/.config/inbox/rules.md` and edit it. Each pattern is a sender address, a domain (`@example.com`) or a word in the subject. Earlier sections take priority.

## Settings
- auto_archive_noise: false   # unattended mode only

## VIP (always Needs me)
- @important-client.com
- boss@mycompany.com

## Needs me
- subject: approval, approve, invoice, contract, urgent
- security alerts

## FYI
- jira@, github.com, @figma.com
- subject: deployed, build passed

## Noise
- newsletter, digest, webinar, "what's new"
- noreply@ marketing and product announcements
- test@ / staging app emails
