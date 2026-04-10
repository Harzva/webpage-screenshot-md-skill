# webpage-screenshot-md

`webpage-screenshot-md` is a Codex skill for capturing reusable section-level screenshots from a webpage and generating Markdown-ready image references.

It is intended for article workflows where page visuals are part of the final output, especially:

- Zhihu drafts
- blog posts
- internal docs
- reusable screenshot pipelines for local static sites

## Package contents

- `SKILL.md`
- `agents/openai.yaml`
- `references/config-example.json`
- `scripts/capture_sections.js`

## Install shape

This repository is packaged so it can be copied or installed into:

```text
~/.codex/skills/webpage-screenshot-md/
```

## Install from GitHub

```bash
skill install https://github.com/Harzva/webpage-screenshot-md-skill
```

After installation, restart Codex so the skill is loaded.

## Recommended usage

Example:

```bash
node scripts/capture_sections.js \
  --url http://127.0.0.1:8766/topic-claude-codex-bridge.html \
  --config ./references/config-example.json \
  --out-dir /absolute/path/to/images \
  --md-out /absolute/path/to/snippets.md
```

## Best fit

Use this skill when:

- the page already has visually strong blocks worth capturing
- the workflow should be repeatable, not a one-off screenshot
- the output needs Markdown image lines ready for insertion into an article

## Design source

This skill was extracted from the `learn-likecc` repo's screenshot-to-Markdown publishing workflow.
