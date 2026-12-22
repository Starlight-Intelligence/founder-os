# Technology

What Starlight Founder OS runs on, why, and what comes next. Checked on 22 December 2026.

## The idea

Any AI can hand in work. Only you can sign it.

Every large AI lab now ships agents, and the best one changes every few months. A founder should be able to change the AI without changing how the company decides. So this app is the desk in the middle. Agents from any lab put work on it, the founder signs or refuses with their own device, and anyone can check the signature later.

```
Claude Code   Codex   Gemini CLI   any other MCP app
        \        |        |        /
         hand in work, ask for the decision       (MCP, on your computer)
                      |
                 check the wording                 (Claims Guard)
                      |
             the founder reads and signs           (passkey)
                      |
        exact text back to the agent, and a receipt anyone can check
```

## What it uses today

| Part | Technology | Why this one |
|---|---|---|
| Agents hand in work | [Model Context Protocol](https://modelcontextprotocol.io/specification/2026-07-28), version 2026-07-28, and the older versions | The common plug for AI tools. One connection serves the apps of competing labs |
| Approval | [Passkeys (WebAuthn)](https://www.w3.org/TR/webauthn-3/) | The private key stays with the founder's device or its password manager. An agent connected through MCP has nothing to approve with |
| Receipt | The signed title, text and time with the public key, in one JSON file | `scripts/verify.mjs` checks it without this app or our servers. What the AI says about itself is in the file too, marked as not signed |
| Comparing labs | [Vercel AI Gateway](https://vercel.com/docs/ai-gateway), or [Ollama](https://docs.ollama.com/api/openai-compatibility) on your own computer | One request format for models from many companies. Ollama is the way out: open models, no account |
| Instructions for agents | [Agent Skills](https://agentskills.io/specification) and [AGENTS.md](https://agents.md) | Plain text that many agents read |
| Wording check | [Claims Guard](https://github.com/frankxai/agentic-business-os/tree/main/packs/claims-guard-pack) | Fixed rules that give the same answer every time |
| Records | JSON files in the `work` folder | You can read, copy and delete them without us |
| App | Node.js and plain HTML, CSS and JavaScript | No packages to install and no build, so there is little that can break or be attacked |

There are no npm packages in this repository. That is a choice, and a pull request that adds one has to say why.

## Why several labs

Connecting every lab sounds better than it is. We looked for evidence on when a second lab helps.

- Different models share mistakes. In a study of more than 350 models, two models that were both wrong gave the same answer 60% of the time on one benchmark ([Kim and others, 2025](https://arxiv.org/abs/2506.07962)).
- A panel of AI judges is smaller than it looks. Ten judges carried about as much information as 3.5 independent ones, and the overlap was stronger among the most accurate models, also across companies ([Hossain and others, 2026](https://arxiv.org/abs/2609.22512)).
- Mixing models in a debate did not beat asking one model several times and counting votes, at 3.4 times the tokens. This was tested on small open models ([Ferreira and others, 2026](https://arxiv.org/abs/2609.35875)).
- AI judges can favour their own work. In a study of medical answers, all eight models ranked their own answers higher ([Ansari and others, 2026](https://arxiv.org/abs/2611.18616)). In another study the preference disappeared when judging was blind ([Chae and others, 2026](https://arxiv.org/abs/2608.18091)).

So the labs do not vote here. They compete, unlabelled, for one signature: the owner's.

### How the comparison works

1. You bring real requests from the past, your rules, and what you answered at the time.
2. Each model answers every request once, with the same instructions.
3. You read all texts in random order, without names, mixed with your own. Each shows what was asked.
4. The result counts how many you would sign for each model. A signed text with a wrong price, fact or promise counts against it.
5. The app names a winner only when chance is an unlikely explanation. It uses Fisher's exact test at 10%, divided by the number of rivals. With six requests and two models, 6 against 2 is a clear result and 6 against 3 is not. Below four requests no result can be clear, so four is the minimum.
6. The best model still has to pass: 5 of 6. When none does, the app says so.
7. If you turn down more than a quarter of your own texts, there is no result. The rules come first.

Run it again when a new model comes out. It answers a question no public ranking can: whose work would you put your name on?

## What leaves your computer

| Action | Goes to |
|---|---|
| Opening the app, approving, receipts | Nothing leaves |
| Connecting an agent | The agent runs under its own account and sends its own work to its own lab |
| Comparing with a gateway key | Your rules and requests go to Vercel and the companies you chose. Your own answers do not. Every request refuses training on your data. By default it also asks for services that agreed not to store it |
| Comparing with Ollama | Nothing leaves. Ollama's cloud models are left out |

## Leaving a supplier

- **Another agent:** connect it with one command. The work folder stays the same.
- **Another model:** choose it in the list. No model name is written in the code.
- **Another gateway:** set `AI_GATEWAY_URL` to a service with the same chat format and the same kind of model list. Few services have both today, so this may need a small change in `src/labs.mjs`.
- **No supplier:** use Ollama.
- **Without us:** the records are files, the check for receipts is one script, and the licence is MIT.

We have not measured how long a real switch takes. Until we have, we do not promise a time.

## What comes next

In this order. Each one needs a user who asked for it.

1. **Sign from your phone.** Today the passkey belongs to this computer's address, so approval happens here.
2. **Approve inside the chat.** [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview) can show our screen in a chat app.
3. **The obvious check.** Several labs answer the founder's problem without seeing their idea. What keeps coming back is what everyone else will be told to build. We run it by hand with a first group before we build it.
4. **Receipts in a public format.** [W3C Verifiable Credentials](https://www.w3.org/TR/vc-data-model-2.0/) lets other software read them.

## What we watch, and what we leave out

| Technology | Decision |
|---|---|
| Agent2Agent protocol | Watch. It connects agents of different companies, and nobody has asked for that here |
| Agent Payments Protocol (AP2) | Watch. Its signed mandates are close to our receipts |
| C2PA | Watch. It records where content came from. It does not record who approved it |
| OpenTelemetry for AI | Watch. The conventions are still experimental |
| Agent payments with x402 or shop checkout | Leave out. An approval desk has no reason to move money |
| Groups of agents that debate | Leave out. See the evidence above |
| Our own agent framework | Leave out. The labs replace theirs often enough |

## Tested and not tested

**Tested:** an independent review tried to break the approval, the server and the comparison, twice. What it broke was fixed, and most of those attacks are now tests. Also the official MCP clients, version 2.6.0 with the current protocol and version 1.32.3 with the older one. Approval and refusal in Chromium with a simulated passkey. The comparison against a stand-in server.

**Not tested:** a live run against the real gateway or Ollama, a physical fingerprint reader or security key, Safari and Firefox, Windows, and each of the named AI apps by hand.
