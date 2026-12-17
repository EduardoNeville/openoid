# Claude Connectors Directory submission

Owner-run checklist for submitting the Openoid gateway MCP server to the Claude
Connectors Directory (Community listing). This file is repo-side only: the
submission is an **owner action** and is **blocked by gateway #27** (the tool
surface lives in the Rust gateway, not this repo).

## Status (Dec 2026)

- Remote HTTPS MCP is already live at `https://gateway.openoid.dev/mcp`
  (Streamable HTTP). **Remote-only:** local/stdio and MCPB packaging are
  deprecated. Do not build a `.mcpb` bundle for this listing.
- **Blocked by #27** (`EduardoNeville/openoid#27`):
  - every tool in `tools/list` must carry `title`, `readOnlyHint` and
    `destructiveHint`;
  - `run(endpoint, input)` is a catch-all `api_request`-shape tool, which the
    review criteria reject; split it into read/write (or per-action) tools;
  - descriptions must be intent-first ("use when / not for X"), not
    mechanism-first.
- A public docs URL is required by the publish date:
  `https://openoid.dev/docs` must be live and publicly reachable (verify before
  submitting).
- OAuth 2.0 is required only for tools that need authenticated user context.
  Openoid's public catalog is callable without an account, so **no OAuth is
  needed** — do not add one just because the form offers it.
- Submit at `https://claude.ai/directory/manage` from a **paid Claude plan**.
- Flow: automatic policy scan → listed as **Community**; **Verified** is an
  automatic escalation that adds functional testing.
- Criteria change without notice; re-read at submission time:
  - Submission: <https://claude.com/docs/connectors/building/submission>
  - Review criteria: <https://claude.com/docs/connectors/building/review-criteria>
  - Directory Policy §2 D–G (no "always call me first", no keyword stuffing, no
    cross-promotion): <https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy>

## Preflight checklist

Blocked by #27 (gateway repo; confirm live, not on paper):

- [ ] `run` split into `run_read` / `run_write` (or per-action tools); no
      catch-all `api_request` tool with a `method` parameter.
- [ ] Every tool in live `tools/list` carries `title`, `readOnlyHint` and
      `destructiveHint`.
- [ ] Every tool description answers "use when / not for"; provider
      enumeration is out of the server `instructions` string.
- [ ] Surface stays small (3–4 tools; well under the 30–50 selection-degradation
      threshold).

Repo-side (this repo; re-check before the owner submits):

- [ ] `https://openoid.dev/docs` is live and publicly reachable with no sign-in.
- [ ] `https://gateway.openoid.dev/mcp` is healthy and answers `tools/list`
      (see step 5 below for a quick client check).
- [ ] Listing copy pasted from "The block" in
      [`../distribution.md`](../distribution.md), with the URLs below. Skip the
      root `openoid.dev/openapi.json` and `openoid.dev/llms.txt` rows from that
      block: those Node routes were removed and are not listing URLs.
- [ ] No "always use me", keyword stuffing, price table, paid-tier mention or
      cross-promotion in any field (Directory Policy §2 D–G).
- [ ] Re-read the submission docs and review criteria linked above, plus
      Directory Policy §2, at submission time.
- [ ] `#28` checkboxes updated: re-read criteria, submit, record listing URL and
      outcome.

## Listing copy

Use the canonical positioning ("Openoid is the open-source marketplace for MCP
servers") from `docs/distribution.md`; only these URLs belong on the form:

    Name:        Openoid
    Tagline:     The open-source marketplace for MCP servers
    Description: Openoid is the open-source marketplace for MCP servers. Publish your
                 MCP server and we host it. Every tool in the catalog is one key away,
                 free to use, MCP-native, works with Claude Code, Cursor, and any MCP
                 harness. BYOK where a tool needs the provider's own account; you pay
                 that provider directly. MIT licensed.
    Website:     https://openoid.dev/
    Docs:        https://openoid.dev/docs
    MCP server:  https://gateway.openoid.dev/mcp
    GitHub:      https://github.com/EduardoNeville/openoid
    Sign-in:     Not required to browse the catalog or to call the MCP server; an
                 account is needed only to publish a tool.
    License:     MIT

For quick manual testing (and the deeplink format owned by #30), the official
custom-connector install link is:

    https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Openoid&connectorUrl=https%3A%2F%2Fgateway.openoid.dev%2Fmcp

## Submit (owner action)

Do not submit from a worker session: this requires the owner's paid Claude
account at `claude.ai/directory/manage`.

1. Sign in to Claude with a paid plan and open
   <https://claude.ai/directory/manage>.
2. Re-read the submission docs, review criteria and Directory Policy §2 (links
   above). Tick the `#28` checkbox.
3. Add the remote MCP server:
   - URL: `https://gateway.openoid.dev/mcp` (Streamable HTTP; remote-only, no
     local command, no MCPB file).
   - Auth: none for public tools; do not configure OAuth.
   - Copy, website, docs and repo URLs: from the block above.
4. Re-check that the form fields contain no price/free-tier claims beyond the
   canonical copy, no "always call me first" language, and no dead links.
5. Test the server in Claude before submitting: either the custom-connector
   deeplink above, or
   `claude mcp add --transport http openoid https://gateway.openoid.dev/mcp`.
   Confirm each tool shows a title, the read-only/destructive hints, and an
   intent-first description.
6. Submit and wait for the automatic policy scan. Expect a **Community**
   listing; Verified is an automatic escalation with functional testing.
7. Record the listing URL, submission date and reviewer outcome in the table
   below, and update #28.

## Review outcome record

Append a row per submission or resubmission; link the listing and any
follow-up issue.

| Listing URL | Submission date | Reviewer outcome | Follow-ups |
| --- | --- | --- | --- |
| — | — | Not submitted — blocked by #27 | Finish preflight, then owner submits |
