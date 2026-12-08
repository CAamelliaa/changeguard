# Devpost 提交草稿字段

## Project name
ChangeGuard — Jira change/deploy risk Rovo Agent

## Tagline
Score change risk from live Jira incidents and similar failures before you ship.

## Category
Apps for Software Teams

## Bonus prizes to claim
- Best Agents - Rovo/Assignable agents
- Best app with Atlassian MCP

## Built with
Forge, Rovo Agent (`rovo:agent`), Rovo MCP (`rovo:mcp`), Jira Cloud REST, Node.js 24

## What it does
ChangeGuard is a Forge Rovo Agent (and MCP tool server) for software/ops teams. It reads the current Jira issue, finds related open incidents and similar past failures, then returns a deterministic 0–100 risk score with a clear go/no-go recommendation and checklist. It can post the brief as a comment and create follow-up tasks.

## How it meets the tech requirement
Built entirely as an Atlassian Forge app integrating Jira + Rovo. Uses `rovo:agent` with multiple `action` modules backed by Forge functions (`@forge/api` → Jira). The same actions are exposed through `rovo:mcp` for Studio/custom agents and (optionally) external MCP clients.

## Installation / Access
- Installation link: _(paste forge share link — blocked until `forge login`)_
- App ID: _(paste ari:cloud:ecosystem::app/... after register)_
- Site notes for judges: enable Rovo; open a Jira issue → Chat → ChangeGuard

## Demo video
_(YouTube public URL, under 5 minutes)_

## Repo
https://github.com/CAamelliaa/changeguard

## AI disclosure (short)
Agent orchestration uses Atlassian Rovo. Risk scoring is deterministic JavaScript in-repo (`src/risk.js`, unit-tested). No third-party paid LLM API keys are required for core demos.

## Local verification (no Atlassian login)
```bash
npm test   # offline unit tests (no Forge login)
npm run lint
```
