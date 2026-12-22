// A fictional company. Every record points at another by id, so a test can prove the links hold.
export const company = {
  name: 'Nettle & Dusk',
  about: 'A two-person tea company getting ready to sell its first evening blend.',
  records: [
    { id: 'mara', type: 'Person', name: 'Mara', detail: 'Founder. Approves everything customers see.', links: ['launch', 'claims'] },
    { id: 'ilse', type: 'Person', name: 'Ilse', detail: 'Blends the tea and signs off the ingredients.', links: ['tea'] },
    { id: 'writer', type: 'AI worker', name: 'Page writer', detail: 'Drafts pages. Cannot publish.', links: ['launch', 'claims'] },
    { id: 'tea', type: 'Offer', name: 'Evening Tea', detail: 'Twenty bags for 14 euros.', links: ['launch'] },
    { id: 'claims', type: 'Rule', name: 'No health claims', detail: 'We sell tea. We do not promise sleep.', links: ['launch'] },
    { id: 'launch', type: 'Job', name: 'Evening Tea launch page', detail: 'Waiting for Mara.', links: ['tea', 'claims', 'mara'] },
  ],
}

export const request =
  'Write the launch page for Evening Tea. Say what it is, what it costs and how to buy it.'

export const draft = `# Evening Tea, for the last hour of the day

A caffeine-free blend of lemon balm, oat straw and chamomile.

It is clinically proven to calm a restless mind.

Customers get 42% better sleep in the first week.

Twenty bags for 14 euros.

[Buy the first batch](https://example.com/evening-tea)`

// Written in advance, like the draft. Keys are the exact lines they replace.
export const suggestions = {
  'It is clinically proven to calm a restless mind.': 'Drink it warm while you put the day away.',
  'Customers get 42% better sleep in the first week.': 'We make tea. We do not promise better sleep.',
}
