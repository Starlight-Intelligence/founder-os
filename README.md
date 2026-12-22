# Starlight Founder OS

Any AI can hand in work. Only you can sign it.

Starlight Founder OS is an open workspace for founders, made by [Starlight Intelligence](https://github.com/Starlight-Intelligence). The AI you already use puts its work on your desk. You read it and approve it with your fingerprint, your face or the PIN of your device. The AI gets back exactly the words you signed, and you keep a receipt that anyone can check.

It is early. It runs on your own computer, for one person.

## Try it

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing to install.

```bash
git clone https://github.com/Starlight-Intelligence/founder-os
cd founder-os
npm start
```

Open http://localhost:4173 and set up your signature.

**Connect your AI.** The app shows the command for Claude Code, Codex, Gemini CLI and other apps that support MCP. Then ask your AI to write something and hand it in. It has three tools: check a text, hand in work and see what you decided. There is no tool to approve.

**Find out which AI you would sign for.** Models from different companies answer the same six requests from your past. You read the answers without names, mixed with your own, and decide which ones you would sign. This needs a [Vercel AI Gateway](https://vercel.com/docs/ai-gateway) key, which costs money for each text, or [Ollama](https://ollama.com) with models on your own computer. Put the key in a file named `.env` in this folder and start the app again:

```
AI_GATEWAY_API_KEY=your-key
```

Set a spending limit on the key when you create it. The app shows about how much a comparison can cost before you start it, and the limit is what guarantees it.

**Check a receipt.** Anyone with this repository can do it. They need the name of your key. It is on your Approve page, and you tell it to them yourself:

```bash
node scripts/verify.mjs receipt.json "ab12 cd34 ef56 7890"
```

## See the demo company

Open http://localhost:4173/demo/. An AI worker has drafted a launch page for an invented tea company, and two lines in it should never go out. Find them, fix them, approve the page and download the receipt.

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
| Handing in work from another AI | Real. Tested with the official MCP clients |
| The approval in the app | Real. Your device signs the exact words. Change one and the approval is gone |
| The receipt from the app | Real. A separate script checks the signature |
| The comparison of AI models | Real, and tested against a stand-in server only. Nobody has run it against the live gateway yet |
| The wording check | Real. [Claims Guard](https://github.com/frankxai/agentic-business-os/tree/main/packs/claims-guard-pack) runs on your computer |
| The signature test | Real. It works with your own text files |
| The approval in the demo | A typed name. It shows the idea and proves nothing |
| The demo company and its people | Fictional |
| The AI draft in the demo | Written in advance. No AI model runs |
| Publishing | Not built |

Claims Guard looks for risky wording, such as "clinically proven" or a percentage without a source. It does not know whether a claim is true, and it is not legal advice.

## How it fits with Agentic Business OS

[Agentic Business OS](https://github.com/frankxai/agentic-business-os) is the base: a website template, rules, checks and skill packs. Founder OS is the app on top, where a founder sees the work and decides. You can use the base without the app.

This repository keeps an unmodified copy of Claims Guard. [`source.json`](vendor/claims-guard/source.json) records the commit it came from, and a test fails if the copy changes.

## Your data

Your work is stored as plain files in the `work` folder. Copy the folder to keep a backup, and delete it to start again. If you lose your key, start a new folder with a new signature. Old receipts stay valid under the old key name. Your key can be on more than one of your devices, because a password manager may copy it between them.

The signature protects you from an AI that is connected to this app. It does not protect a computer that somebody else controls:

- A program with access to all your files could replace your key. The key name would then be different, which is why people who check a receipt should get that name from you.
- It could also put back an older version that you once approved. The app cannot see that.
- Your device asks for your fingerprint on behalf of "localhost", which can be any program on your computer. Only confirm it right after you press "Approve with my device" here. The app refuses a signature from another page, and a receipt made from one shows a different key name. A program that takes over this app's own address while the app is off could still ask you.

## The technology

[docs/TECHNOLOGY.md](docs/TECHNOLOGY.md) explains what we use, why several AI labs are connected, what leaves your computer, how to leave a supplier and what comes next. The rules for every screen are in the [specification](docs/SPEC.md).

## Other projects called Founder OS

Several unrelated projects and companies use those words. This one shares no code or design with them and is not affiliated with any of them.

## Contributing

Run `npm test` before you open a pull request. Include a test for any change to the check, the approval or the receipt. [AGENTS.md](AGENTS.md) has the working rules for people and coding agents.

## Licence

[MIT](LICENSE). The fonts in `demo/fonts` use the SIL Open Font License.
