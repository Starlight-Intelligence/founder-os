# Specification

## The person and the job

A founder who runs a small business and already uses AI for drafts. They want to hand over a job without publishing something false.

The first version is done when a person who has never seen it finishes the demo on a phone in under three minutes, without help or an account. That has not been tested with people yet.

## Screens

| Screen | Question it answers | It must |
|---|---|---|
| Today | What needs me now? | Show one thing first and link to it |
| Job | What did I ask for, and what happened? | Show the request and each step, and say what was simulated |
| Approval | Can this go out? | Mark each stopped line where it stands, say why, and let the founder fix it there |
| Company | What is this business made of? | Show people, offers, rules and jobs with their connections |
| Receipt | What did I approve? | Download as a plain text file that is readable without this app |

## Rules

1. A page with an open finding cannot be approved.
2. An approval has a name, a time and a fingerprint of the exact text.
3. Any edit removes the approval.
4. A receipt is only written for text that matches its approval.
5. An AI worker cannot approve or publish.
6. Anything simulated is labelled where the founder sees it.
7. Failed and unknown states are shown as they are. Nothing looks connected or finished when it is not.

The code for rules 1 to 4 is in `src/job.mjs`, with tests in `test/job.test.mjs`.

## The signature test

It answers one question: is this AI ready to work under my name? The rules are in `src/signature.mjs`, with tests in `test/signature.test.mjs`.

1. The pieces are shuffled, and nobody sees who wrote them until every piece has an answer.
2. Turning a piece down needs a reason.
3. The AI passes when the owner signs five of every six pieces, 10 of 12 in a full test, and no signed piece has a wrong price, fact or promise.
4. When the owner turns down more than a quarter of their own work, there is no result. The written rules come first.
5. Fewer than 12 AI pieces or 8 own pieces is always shown as practice.

Why 10 of 12: work that is good 9 times in 10 passes this count 89% of the time. Work that is good 6 times in 10 passes 8% of the time. That is enough to decide whether to start, and too little to promise that nothing goes wrong. The count for work that is good 7 times in 10 is 25%, so keep checking after the test.

## Limits

- Nothing is stored. Reloading the page starts again.
- The name on an approval is typed in and is not verified. Real use needs a sign-in.
- The fingerprint shows whether text changed. It is not a signature and does not prove who approved.

## Not in the first version

Accounts, live integrations, agent counts, chat, a graph view and payments.
