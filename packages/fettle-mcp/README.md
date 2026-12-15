# @brainchildstudio/fettle-mcp

An MCP server that lets an AI read your design system's rules, tokens and components, then check the code it wrote.
It is read-only, runs on stdio, and needs no install step beyond `npx`. Node 20 or later.

## Add it

Claude Code:

```bash
claude mcp add fettle -- npx -y @brainchildstudio/fettle-mcp
```

Codex:

```bash
codex mcp add fettle -- npx -y @brainchildstudio/fettle-mcp
```

Cursor and other clients, in `mcp.json`:

```json
{
  "mcpServers": {
    "fettle": {
      "command": "npx",
      "args": ["-y", "@brainchildstudio/fettle-mcp"]
    }
  }
}
```

## Tools

| Tool | What it does |
|---|---|
| `list_rules` | Every design rule, one line each: id, group, title, summary, severity, fix mode. |
| `get_rule` | One rule in full: reason, how to fix, good and bad examples. |
| `get_tokens` | Runs the token engine with the dials you give and returns the CSS variables. |
| `list_components` | The shared UI components, extracted from source. |
| `get_component` | One component's props, defaults, tokens it reads and a usage example. |
| `lint_code` | Runs ds-lint on a code string and returns violations and a score. |
| `suggest_fix` | Applies ds-lint auto fixes to a code string and returns a diff. |

Resources: `ds://llms.txt` (short rule summary and workflow) and `ds://DESIGN.md` (token values and full rules).

Typical flow: read `list_rules` and `get_component` before building a screen, run `lint_code` after, then `suggest_fix` for what can be fixed automatically.

## Notes

- Components, lint config and docs are baked in at build time, so the server works in any project and never reads your files.
- Rule and component text is mostly Korean.

More about Fettle: https://fettle.brainchild.studio
