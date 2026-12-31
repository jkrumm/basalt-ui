---
name: QuestionCard
use when: 'a model or an agent asks the person to choose, and can propose one answer'
never when: 'a tool call waits for a yes or a no (use ApprovalCard), or the person confirms an action of their own (use a Dialog)'
instead: [ApprovalCard, Dialog]
subpath: basalt-ui/ai
peers: []
slots: [ai-question]
---

# QuestionCard

One question to a person: who asks, one matter, two to four answers with the proposed one chosen,
their own words, and what happens without an answer. It takes the full width it is given, so it
can stand docked over a composer. A long reason folds to two lines with More, so the answers stay
in reach; unfolding it keeps the pick and the typed words. While it is open, keys 1 to 4 pick an answer and Enter sends
it, from inside the card, or with nothing focused while it is the only open card. Several matters are stepped through; the
pick and the typed words reset when the matter changes. The card keeps the words only while it is
mounted: an app that unmounts it keeps them with `onDraftChange` and `defaultOwnText`.

## Signature

```ts
QuestionCard({ who, matterId, question, why, answers, proposed, ownWords, defaultOwnText, onDraftChange, unanswered, step, answered, onAnswer, onLater, className, }: QuestionCardProps): ReactElement
  who: string  // Who asks, as a sentence (`Mail in daily use asks`)
  matterId?: string  // Names the matter where one card steps through several: a new name starts from its own proposal with empty words
  question: string  // The one matter, in one sentence
  why?: string  // Why it is asked
  answers: readonly { value: string; label: string; }[]  // Two to four answers
  proposed: string  // The `value` of the answer the asker proposes: marked, and chosen until the person picks
  ownWords?: boolean  // A last row for the person's own words
  defaultOwnText?: string  // The own words the matter starts with, read when the card mounts or the matter changes
  onDraftChange?: ((text: string) => void)  // The own words after every keystroke, so an app keeps the draft per `matterId` and gives it back as `defaultOwnText`; drop it once the answer has arrived
  unanswered?: string  // What happens without an answer (`No answer: after 12 hours`)
  step?: { current: number; total: number; onStep: (next: number) => void; }  // Several matters at once: this is number `current` of `total`, and the arrows ask for another
  answered?: string  // Set once answered: the card becomes one thin line, the question and this answer
  onAnswer: (answer: QuestionAnswer) => void | Promise<unknown>  // Send the answer
  onLater?: (() => void)  // Put the matter aside; without it there is no button
  className?: string  // Layout only (`w-full`, `max-w-3xl`)
```

`QuestionAnswer`, `QuestionCardProps` import from `basalt-ui/ai`: `import type { QuestionAnswer, QuestionCardProps } from 'basalt-ui/ai'`.

## Example

```tsx
<QuestionCard who="Mail asks" question="Ask for the passkey each time?" proposed="12h"
  answers={[{ value: '12h', label: 'After 12 hours' }, { value: 'each', label: 'Every time' }]}
  onAnswer={(answer) => send(answer)} />
```
