# ChangeGuard

**Codegeist 2026** Forge app: a **Rovo Agent** plus **MCP tools** that help software/ops teams assess **change & deploy risk** inside Jira.

Official hackathon: [Codegeist 2026](https://codegeist2026.devpost.com/) · Rules: [/rules](https://codegeist2026.devpost.com/rules)

## Why this exists

Shipping without shared context is how outages happen. ChangeGuard pulls Jira issue context, open incidents, and similar past failures, then returns a **0–100 risk score**, band (`LOW` / `MEDIUM` / `HIGH` / `CRITICAL`), recommendation, and checklist — optionally as a Jira comment or follow-up tasks.

## Bonus targets

| Bonus | How ChangeGuard qualifies |
| --- | --- |
| **Best Agents – Rovo/Assignable** ($1,500 × 6) | `rovo:agent` + multiple `action` modules |
| **Best app with Atlassian MCP** ($1,500 × 6) | `rovo:mcp` exposing the same actions as tools |
| Category | **Apps for Software Teams** |

Marketplace listing is **optional** (separate $1,500 × 6). Not required to submit.

## Architecture

```
Rovo Chat / Automation / Studio agents
        │
        ▼
  changeguard-agent (rovo:agent)
        │ uses actions
        ▼
  Forge functions (src/index.js)
        │ @forge/api → Jira REST
        ▼
  Jira Cloud project data

Same actions also exposed via changeguard-mcp (rovo:mcp)
```

### Actions / MCP tools

| Key | Verb | Purpose |
| --- | --- | --- |
| `get-issue-context` | GET | Issue summary, priority, labels, links |
| `find-related-incidents` | GET | Open incidents / high-priority bugs in project |
| `find-similar-changes` | GET | Keyword-similar past work; highlights failures |
| `assess-change-risk` | GET | Hydrated 0–100 score + brief |
| `post-risk-brief` | CREATE | Comment the brief onto the issue |
| `create-followup-checklist` | CREATE | Create checklist tasks |

Deterministic scoring lives in `src/risk.js` (unit-tested; no network).

## Repository layout

```
manifest.yml
package.json
src/index.js      # Forge action handlers
src/jira.js       # Jira REST helpers
src/risk.js       # Pure risk scoring
resource/agent/prompts/changeguard.txt
static/icons/changeguard.svg
test/risk.test.js
docs/USER_STEPS.md
docs/SUBMISSION.md
.env.example
```

## Offline risk-brief demo

```bash
npm run demo:brief
```

Prints a sample ChangeGuard brief using only `src/risk.js` (no Jira / Forge).

## Local checks (no Atlassian login)

```bash
npm install
npm test
npm run lint
```

## Forge deploy (needs your Atlassian account)

See **[docs/USER_STEPS.md](docs/USER_STEPS.md)** for the one-shot checklist (API token, `forge login`, register app id, deploy, install, share link, demo video, Devpost).

High level:

```bash
npm install -g @forge/cli@latest   # Node 22/24 LTS
forge login
# Replace placeholder app.id — prefer: forge register   (or recreate via forge create)
forge deploy
forge install                      # or: forge install --demo-site
forge share                        # installation link for judges
```

> **Secrets:** never commit API tokens. Use `forge login` or env vars from `.env.example`. This repo ships **no** real keys.

## AI / Rovo notes

- Agent behavior uses Atlassian **Rovo** (prompt + actions). Forge LLMs are **not** required.
- Comply with Atlassian Acceptable Use Policy for AI offerings.
- Risk math is deterministic application code; the LLM only orchestrates tools and explains results.

## License

MIT — see hackathon IP terms on Devpost for submission license to Sponsor for judging/promotion.
