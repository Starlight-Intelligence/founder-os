---
name: hand-in-work
description: Use when you finish a text that will go out under the founder's name, such as a reply, quote, page or post. Checks the wording and hands it to Starlight Founder OS for approval through the founder-os MCP server.
license: MIT
---

# Hand in work

1. Finish the text. Use only facts you were given. Ask when a price, date or promise is missing.
2. Call `check_text`. Fix what it finds by changing the claim. Do not reword a claim to slip past the check.
3. Call `hand_in_work` once, with a short title, what was asked, and the full text. Tell the founder the title and the state you got back. `stopped` means the check found something that one of you has to change.
4. Call `get_work` when the founder says they decided. Use exactly the text it returns, because the founder may have changed it.

Never publish, send or use a text that is not approved. Never ask the founder to approve in the chat: only their device counts. When the founder changed your text, compare it with yours and tell them which rule you would add for next time.
