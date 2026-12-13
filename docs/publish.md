# Publishing a tool

Openoid is an open-source marketplace for MCP servers. A publisher submits a
server, a maintainer reviews it, and the entry joins the catalog so people and
agents reach its tools through one origin, one free key, one run log. Publishing
is free and there is no seat, card or invoice.

Calling the catalog never needs an account. Publishing does: a submission has to
carry a real identity, an email and a password, because a reviewed entry has an
owner we can reach.

## What we host, and what we do not

We host the catalog, the REST API and the MCP server that fronts it: the listing,
the description, the tool contracts and the generated agent documents. That is
what "hosted" means here.

We do not run your server process. A `stdio` entry records the command a stranger
runs from your public repository; an `http` entry points at the HTTPS endpoint you
operate. Your repo and your docs stay the source of truth, and the entry points at
them rather than restating them.

## What a submission needs

Sign in at [`/publish`](https://openoid.eduardoneville.com/publish), then submit
the form. One submission is one object:

| field | rule |
|---|---|
| `name` | 1 to 80 characters, the display name |
| `repo_url` | required, `https`, at most 300 characters, the public source repository |
| `homepage_url` | optional, `https`, the server's own documentation or landing page |
| `transport` | `stdio` or `http` |
| `tools` | 1 to 20 names, each 1 to 80 characters, one line per tool |
| `needs_provider_key` | boolean: must a caller bring the provider's own key? |
| `license` | 1 to 40 characters, e.g. `MIT`, `Apache-2.0`, `proprietary` |
| `notes` | optional, at most 2000 characters, anything the reviewer should know |

The rules are enforced by the API, so a mistyped field comes back as
`400 invalid_submission` with a `details.field` rather than a silent rejection.

Requirements behind the fields:

- The tools must work when called by a stranger.
- A `stdio` server must start from a clean checkout of the public repo you name.
- An `http` server must be publicly reachable over TLS. Loopback, host-only and
  VPN-only servers are excluded on purpose.
- If a tool needs the provider's own account, set `needs_provider_key: true` and
  say so in the notes. The caller then brings their own key and pays that provider
  directly; we never sit in that payment.

## Review

A maintainer checks three things, in order:

1. The server starts, or the remote URL answers.
2. The tool list matches what the server actually exposes.
3. The description and the key flag are accurate about the data and the account.

Expect questions, not gatekeeping: review exists so callers are not sent into a
broken tool. We may ask you to trim the tool list or split a server that exposes
two unrelated things.

## Submission status

A new submission starts `pending`. `GET /v1/me/submissions` and the account page
list your submissions newest first, with that status.

While a submission is pending it has not shipped. If you need to change or
withdraw it, email the maintainer; there is no separate edit endpoint yet.

Once a submission is accepted the entry is added to the catalog by a maintainer
and the hosted listing goes live. If it is declined, we tell you why, so you can
fix the server and submit again. Submitting the
same repository twice while an earlier submission is still pending returns
`409 already_pending`.

There is no email delivery yet: the account page is the record, not your inbox.
No password reset either, so keep the password somewhere safe.

## The pull request path

The form is the normal way to publish an MCP server. A pull request against
[`data/catalog.local.json`](../data/catalog.local.json) is the fallback, and it is
what we use for catalog endpoint entries that are not MCP servers at all: an HTTP
tool with a fixed request shape and an input schema.

If you go this way:

1. Add one entry to `data/catalog.local.json` with the endpoint id, name, provider,
   price, method and path, and the input schema.
2. Run `node test/catalog.test.mjs` and `node test/boot.test.mjs`.
3. Open the PR. Small, reviewable diffs get merged fastest.

An entry that does not validate fails loudly at ingest instead of publishing an
empty card. For an MCP server, use the form: a submission carries the submission
record, the status and the publisher identity that a JSON row does not.

If the issue form is all you have, open
[publish a tool](https://github.com/EduardoNeville/openoid/issues/new?template=publish-tool.yml)
with the same fields and we will submit it with you.

## Changes and takedown

Want the entry changed, delisted or marked unmaintained? Open an issue or email
the maintainer from the address in the repository. A removal request from the
publisher is applied without argument.

If an upstream server disappears, the entry is retired rather than silently
rewritten, so a dead link is visible instead of a listing that pretends to work.
