# Working rules

Starlight Founder OS is a public repository. Read `docs/SPEC.md` before changing a screen or a rule.

## Where things go

| Path | Content |
|---|---|
| `src/job.mjs` | Check, approval and receipt. No browser code |
| `src/signature.mjs` | The signature test: shuffle, answers, result and report. No browser code |
| `src/company.mjs`, `src/signature-sample.mjs` | The fictional company |
| `demo/` | The screens. Plain HTML, CSS and JavaScript, no build step |
| `vendor/claims-guard/` | Unmodified copy. Change it in agentic-business-os, then update the copy and `source.json` together |

## Rules

1. Work on a branch and open a draft pull request. Do not push to `main`.
2. Run `npm test`. A change to the check, approval or receipt needs a test that fails without it.
3. For a screen change, look at it at 375, 768 and 1440 pixels, in light and dark, and use it by keyboard.
4. Add no dependency without a reason in the pull request.
5. Put no customer data, private strategy, prices under discussion or secrets here.
6. Do not copy code, screens or wording from other projects called Founder OS.
7. Write the product name as "Starlight Founder OS". Use short sentences and everyday words. Say what is simulated.
8. Merging, releasing and changing the repository's visibility are Frank's decisions.
