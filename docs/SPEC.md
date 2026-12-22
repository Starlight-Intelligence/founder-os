# Specification

## The person and the job

A founder who runs a small business and already uses AI for drafts. They want to hand over a job without publishing something false.

The first version is done when a person who has never seen it finishes the demo on a phone in under three minutes, without help or an account. That has not been tested with people yet.

## Screens

| Screen | Question it answers | It must |
|---|---|---|
| Approve | What needs me now? | List the work with its state, and set up the signature first |
| One piece of work | Can this go out under my name? | Show what was asked, who handed it in and every finding, and let the founder change the text |
| Compare AI | Which AI would I sign for? | Show about how much it can cost before it starts, hide who wrote what until the end, and say when the result is too close |
| Connect an AI | How does my AI hand in work? | Give a command that works, and say what the AI cannot do |

The demo with the fictional company has its own screens:

| Screen | Question it answers | It must |
|---|---|---|
| Today | What needs me now? | Show one thing first and link to it |
| Job | What did I ask for, and what happened? | Show the request and each step, and say what was simulated |
| Approval | Can this go out? | Mark each stopped line where it stands, say why, and let the founder fix it there |
| Company | What is this business made of? | Show people, offers, rules and jobs with their connections |
| Receipt | What did I approve? | Download as a plain text file that is readable without this app |

## Rules

1. A page with an open finding cannot be approved.
2. An approval in the app is a signature by the founder's device over the job, its title, the time and a fingerprint of the exact text. The app wrote that sentence itself, it can be used once, and the signature has to come from the app's own page. The device has to check a fingerprint, face or PIN each time. In the demo it is a typed name.
3. Any edit removes the approval.
4. A receipt is only written for text that matches its approval.
5. An AI worker cannot approve or publish.
6. Anything simulated is labelled where the founder sees it.
7. Failed and unknown states are shown as they are. Nothing looks connected or finished when it is not.

8. The state of a piece of work is worked out from its text and signature every time it is read. A file that says it is approved proves nothing.
9. An agent gets the text back only when it is approved.
10. Text with characters that hide or reorder it is refused. What the founder reads is what they sign. When the founder pastes such text, the app takes the characters out.
11. What an AI says about itself, or about the request, is shown as its own claim.
12. The app names a best model only when chance is an unlikely explanation.

The code for the demo is in `src/job.mjs`. The code for the app is in `src/passkey.mjs`, `src/store.mjs`, `src/mcp.mjs`, `src/labs.mjs` and `src/compare.mjs`. Rules 1 to 5 and 8 to 12 have tests in `test/`. Rules 6 and 7, and how rule 11 looks on screen, are checked by looking.

## The signature test

It answers one question: is this AI ready to work under my name? The rules are in `src/signature.mjs`, with tests in `test/signature.test.mjs`.

1. The pieces are shuffled, and nobody sees who wrote them until every piece has an answer.
2. Turning a piece down needs a reason.
3. The AI passes when the owner signs five of every six pieces, 10 of 12 in a full test, and no signed piece has a wrong price, fact or promise.
4. When the owner turns down more than a quarter of their own work, there is no result. The written rules come first.
5. Fewer than 12 AI pieces or 8 own pieces is always shown as practice.

Why 10 of 12: work that is good 9 times in 10 passes this count 89% of the time. Work that is good 6 times in 10 passes 8% of the time. That is enough to decide whether to start, and too little to promise that nothing goes wrong. The count for work that is good 7 times in 10 is 25%, so keep checking after the test.

## Limits

- The app is for one founder on one computer. Every approval happens on that computer.
- The name of an agent is what the connecting app says about itself. It is a label.
- The time in an approval comes from the founder's computer.
- Someone who can change the files can put back an older approved version. The app cannot notice that.
- The wording check looks for known patterns. Letters from another alphabet that look the same get past it, so the founder still has to read.
- In the demo nothing is stored, and the approval is a typed name without proof.

## Not in the first version

Accounts, publishing, agent counts, chat, a graph view and payments.
