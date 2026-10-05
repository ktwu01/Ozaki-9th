# Comments and PR Descriptions

Comments should only document non-obvious reasons. Do not retain intermediate attempts. PR descriptions should cover final behavior and trade-offs that are not visible in the diff. Do not describe states that were never merged.

# Deliverable Copy

User-facing UI, PDFs, slide decks, reports, screenshots, and exported files exist to serve the product goal and must read like real product content.

- Do not put agent reasoning, implementation rationale, design reasoning, debugging, or plans into the deliverable.
- Do not use copy such as “I will,” “we can,” “this page demonstrates,” or “implemented,” except where it is actual product help or an empty-state message.
- Keep implementation rationale, verification, limitations, and trade-offs in chat, code comments, PR descriptions, documentation, or plan files.
- If the user explicitly requests methodology, rationale, or a work log in the deliverable, include it.
- Write for a smart 16-year-old without a technical background. Explain unavoidable technical terms in plain language.

# What to Keep and Remove on Screens

Apply this rule to every opening slide, transition, gameplay scene, menu, and ending screen. Keep copy that helps the player understand the story, their current situation, or their next action. Remove copy that repeats that information or interrupts it with project administration.

## Keep

- Scene and trial names that establish the story, and short descriptions that explain what happens. Keep each Ozaki trial's name and its action, such as “Emerging Force” and “Ride the rapids.”
- Arrival and transition messages that orient the player. **“You are now at the Starship.” is essential and must stay.** Do not treat it as redundant with the entry button: the heading establishes where the player is; the button tells them what to do.
- Clear action buttons. **“Enter the airlock” is essential and must stay.** Preserve Start, Jump, Retry, Resume, and other actions needed to play.
- Pause/play, skip, and previous/next controls for the opening; accessibility settings; loading and recovery messages.
- Instructions when a control first becomes relevant, or when the player opens help/settings. Keep active steering, landing, and skiing guidance that the player needs to succeed.
- Story dialogue, subtitles, and ending lines that carry meaning. Do not delete narrative merely because it is not a button or instruction.
- Progress or measurements when they help the player understand the sequence or make a decision. Show one useful progress indicator rather than competing counts.

## Remove or Relocate

- Development status, roadmap promises, and production notes, such as “Journey · Challenge in development.” Put these in project documentation.
- Redundant brand/source labels, such as “SpaceX · Starship” above the Starship arrival heading. Put attribution in credits when it is needed.
- Generic platform labels, such as “Desktop & keyboard,” on story and transition screens. Put specific control guidance in settings/help or show it when the player needs it.
- “Title” navigation on cinematic and boarding screens. Keep the controls needed to navigate or skip the opening.
- Duplicate counters. The trial ordinal “01 / 08” and the overall card counter “2 / 10” should not compete on the same screen; prefer the trial ordinal on trial slides.
- Source/year labels such as “Point Break · 2015” when the slide already introduces Ozaki's fictional trials. Preserve the source attribution in credits.
- Vague supporting slogans such as “A tribute to nature” when they add no story information. Keep the clarification that the eight trials are fictional.
- Repeated passive status labels, such as “FLIGHT ASSIST ON” or “LANDING ASSIST ON,” when they do not change the player's next action. Keep actionable instructions alongside them.
- Persistent reminders of secondary controls after they have been introduced. Make them available in help/settings or show them again when relevant.

## Editing Discipline

- Remove the extra label, not the essential heading or action beside it. Minimal copy must still orient the player.
- Preserve the distinction between “where I am / what is happening” and “what I do next.” Both can be essential on one screen.
- Do not add replacement slogans, explanations, or badges just to fill the space left by a removal.
- Preserve legally required attribution in an accessible credits location when removing on-screen source labels.
- Treat explicitly protected copy as a requirement. Do not infer permission to remove story content from a preference for less clutter.
