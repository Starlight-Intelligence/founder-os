# Starlight Founder OS

Give AI one job in your business. See what it got wrong before your customers do. Approve it, and keep the receipt.

Starlight Founder OS is an open workspace for founders, made by [Starlight Intelligence](https://github.com/Starlight-Intelligence). It is early: today it is a demo of one job in one fictional company.

## Try it

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing to install.

```bash
git clone https://github.com/Starlight-Intelligence/founder-os
cd founder-os
npm start
```

Open http://localhost:4173. An AI worker has drafted a launch page for a small tea company, and two lines in it should never go out. Find them, fix them, approve the page and download the receipt.

## Take the signature test

Before AI work goes out under your name, find out whether you would sign it. Run `npm start` and open http://localhost:4173/demo/signature.html.

You read pieces without knowing who wrote them. Some are by AI and some are your own. For each one you answer one question: would you sign this? Then you check the facts in the AI pieces you signed.

The rules are fixed before you start:

- You sign at least 10 of 12 AI pieces.
- No AI piece you signed has a wrong price, fact or promise.
- If you turn down 3 or more of your own 8, the test does not count. Your written rules are not clear enough yet.

Try the invented sample or use your own files. They stay in your browser. The test shows whether you would sign the work. It is too small to find problems that happen rarely, and you may recognise some of your own pieces.

## What is real

| Part | State |
|---|---|
| The check that stops the page | Real. [Claims Guard](https://github.com/frankxai/agentic-business-os/tree/main/packs/claims-guard-pack) runs in your browser |
| The approval | Real. It covers the exact words. Change one and the approval is gone |
| The receipt | Real. It records what was stopped, who approved and a fingerprint of the text |
| The signature test | Real. It works with your own text files |
| The company and its people | Fictional |
| The AI draft and the safer wording | Written in advance. No AI model runs |
| Publishing | Not built |

Claims Guard looks for risky wording, such as "clinically proven" or a percentage without a source. It does not know whether a claim is true, and it is not legal advice.

## How it fits with Agentic Business OS

[Agentic Business OS](https://github.com/frankxai/agentic-business-os) is the base: a website template, rules, checks and skill packs. Founder OS is the app on top, where a founder sees the work and decides. You can use the base without the app.

This repository keeps an unmodified copy of Claims Guard. [`source.json`](vendor/claims-guard/source.json) records the commit it came from, and a test fails if the copy changes.

## What comes next

1. Use your own page in place of the sample.
2. Connect a real AI worker to draft it, with your own AI plan.
3. Keep receipts in your own repository.

The rules for every screen are in the [specification](docs/SPEC.md).

## Other projects called Founder OS

Several unrelated projects and companies use those words. This one shares no code or design with them and is not affiliated with any of them.

## Contributing

Run `npm test` before you open a pull request. Include a test for any change to the check, the approval or the receipt. [AGENTS.md](AGENTS.md) has the working rules for people and coding agents.

## Licence

[MIT](LICENSE). The fonts in `demo/fonts` use the SIL Open Font License.
