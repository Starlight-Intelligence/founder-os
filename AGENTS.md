# Working rules

Starlight Founder OS is a public repository. Read `docs/SPEC.md` before changing a screen or a rule.

## Where things go

| Path | Content |
|---|---|
| `app/` | The app: approve, compare AI, connect an AI |
| `src/passkey.mjs`, `src/store.mjs`, `src/text.mjs` | Signatures, the files in `work/` and which characters are allowed. An approval is only ever decided here |
| `src/mcp.mjs`, `scripts/mcp.mjs` | What a connected AI can do. Never add a tool that approves, edits or publishes |
| `src/labs.mjs`, `src/compare.mjs` | Models from several labs, and the blind comparison |
| `src/server.mjs` | The local server and its protection against other websites |
| `skills/` | Instructions that any AI can load |
| `src/job.mjs` | The wording check, and the approval in the demo |
| `src/signature.mjs` | The signature test: shuffle, answers, result and report. No browser code |
| `src/company.mjs`, `src/signature-sample.mjs` | The fictional company |
| `demo/` | The demo and the signature test. Plain HTML, CSS and JavaScript, no build step |
| `vendor/claims-guard/` | Unmodified copy. Change it in agentic-business-os, then update the copy and `source.json` together |

## Rules

1. Work on a branch and open a draft pull request. Do not push to `main`.
2. Run `npm test`. A change to the check, approval or receipt needs a test that fails without it.
3. For a screen change, look at it at 375, 768 and 1440 pixels, in light and dark, and use it by keyboard.
4. Write no model name into the code. Lists come from the service, because names go out of date.
5. Add no dependency without a reason in the pull request.
6. Put no customer data, private strategy, prices under discussion or secrets here.
7. Do not copy code, screens or wording from other projects called Founder OS.
8. Write the product name as "Starlight Founder OS". Use short sentences and everyday words. Say what is simulated.
9. Merging, releasing and changing the repository's visibility are Frank's decisions.
