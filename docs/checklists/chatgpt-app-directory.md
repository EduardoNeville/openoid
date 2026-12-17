# ChatGPT app directory submission (issue #31)

Status: **blocked by gateway #27 — do this last**, after #27 and the other
agent-visibility work. This is the owner-run submission record and checklist;
nothing here is automated by a PR.

Research snapshot, December 2026. Re-read the vendor criteria at submission
time; OpenAI changes them without notice.

- Review requirements: <https://developers.openai.com/plugins/deploy/app-review>
- Plugin guidelines: <https://developers.openai.com/plugins/plugin-guidelines>
- Evidence and ranked plan: [`../agent-visibility.md`](../agent-visibility.md)
- Canonical listing copy: [`../distribution.md`](../distribution.md)

## Context

- **A bare remote MCP is not listed.** `https://gateway.openoid.dev/mcp` alone
  is not eligible; a **plugin wrapping the gateway remote MCP** is required. That
  wrapper is a gateway-side/owner build, tracked in issue #31.
- **Org identity verification** is required and enforced at review.
- **A public domain** is required (site `https://openoid.dev/`, MCP
  `https://gateway.openoid.dev/mcp`).
- **One published and one in-review version at a time.**
- **Tool scan** runs against the submitted tool definitions; `readOnlyHint`
  (and `destructiveHint`) must be re-checked against the gateway #27
  annotations before submitting and after any tool change.
- **Test cases must pass** in the directory's review environment.
- **"Enhanced distribution" is explicitly not requestable.** Do not ask for it.
- **Expect a slow review, not a fast listing.**

## Preflight / blocked-by checklist

- [ ] Gateway #27 is live: every tool has a `title`, `readOnlyHint` and
      `destructiveHint`; `run` is no longer a catch-all proxy (split/per-action);
      descriptions are intent-first with an explicit "not for" line.
- [ ] Plugin wrapper around the remote MCP `https://gateway.openoid.dev/mcp` is
      built and deployed (gateway-side/owner action, issue #31).
- [ ] Org identity verification is complete in the OpenAI account that will own
      the submission (owner action).
- [ ] Public HTTPS endpoints are live:
      - Website: `https://openoid.dev/`
      - Docs: `https://openoid.dev/docs`
      - MCP: `https://gateway.openoid.dev/mcp`
      - GitHub: `https://github.com/EduardoNeville/openoid`
- [ ] Tool scan is run against the final tool definitions; `readOnlyHint`
      re-checked after the #27 annotation change and recorded here.
- [ ] Test cases are written and pass: one happy path per tool
      (`discover` → `inspect` → `run`), plus a structured error case (unknown
      endpoint 404, invalid input 422) with expected output.
- [ ] Listing copy uses the block in [`../distribution.md`](../distribution.md)
      and only the URLs above. **Do not repeat the stale `/openapi.json` or
      `/llms.txt` URLs** — those paths were removed from Node (404 by design).
- [ ] Copy obeys the plugin guidelines: no "always call me first", no keyword
      stuffing, no cross-promotion, no prices/free tier/credit/per-call rate.
- [ ] Exactly one version is in review; no parallel version submission.
- [ ] No request for "Enhanced distribution".

## Step-by-step submission

All steps are owner actions; none run in CI or from this repo.

1. Confirm every preflight box above is checked.
2. Publish the plugin wrapper build that points at
   `https://gateway.openoid.dev/mcp`.
3. Fill the app listing from the canonical block in
   [`../distribution.md`](../distribution.md): Title, Tagline, Description,
   Website `https://openoid.dev/`, Docs `https://openoid.dev/docs`, GitHub
   `https://github.com/EduardoNeville/openoid`, License MIT, MCP
   `https://gateway.openoid.dev/mcp`. Keep the one-line positioning: "Openoid is
   the open-source marketplace for MCP servers: publish yours, we host it, one
   key, free to use."
4. Add the test cases from preflight and run them to green.
5. Submit the version for review and record the submission date and version in
   the outcome table below.
6. Wait for review. While one version is in review, do not submit another.
7. On decision, record the outcome and listing URL below; update
   [`../agent-visibility.md`](../agent-visibility.md) if the review result
   changes the ranked plan. If approved, add the ChatGPT install deeplink for the
   listing URL.

## Owner / live actions skipped in this change

This PR is docs-only. Not done here:

- No submission to OpenAI and no login to any OpenAI account.
- No plugin wrapper build or gateway code change.
- No live host, container, tunnel or secret changes.

## Review outcome record

| Submission date | Version | Review outcome | Listing URL | Follow-ups |
| --- | --- | --- | --- | --- |
| _not submitted_ | — | — | — | Blocked by gateway #27 and the plugin wrapper; submission is an owner action. |
| | | | | |
| | | | | |

Record each resubmission on a new row, including rejections and reviewer
feedback. Expect a slow review.
