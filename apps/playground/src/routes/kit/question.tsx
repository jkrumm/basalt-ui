import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { Composer, QuestionCard } from 'basalt-ui/ai'
import type { QuestionAnswer } from 'basalt-ui/ai'
import { Page, Section } from 'basalt-ui/page'
import { Button } from 'basalt-ui/ui/button'
import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
import { unwired } from '../../demo/unwired'

type Matter = {
  readonly matterId: string
  readonly who: string
  readonly question: string
  readonly why: string
  readonly answers: readonly { readonly value: string; readonly label: string }[]
  readonly proposed: string
  readonly unanswered: string
}

/** Value and words of each answer: a sample asker's sentences, not labels of the app. */
const answersOf = (...rows: readonly (readonly [string, string])[]) =>
  rows.map(([value, label]) => ({ value, label }))

/** The sample matters, as an asker would send them: the two stepped through and the long one. */
function useMatters(): { pair: readonly [Matter, Matter]; long: Matter } {
  const { t } = useLingui()
  return {
    pair: [
      {
        matterId: 'passkey',
        who: t`Mail in daily use asks`,
        question: t`Ask for the passkey each time?`,
        why: t`Sending opens for 12 hours after one unlock. Every time is safer and slower.`,
        answers: answersOf(['window', t`When the 12 hours are over`], ['each', t`Every time`]),
        proposed: 'window',
        unanswered: t`Nobody can send without it.`,
      },
      {
        matterId: 'pictures',
        who: t`Menus for senders and files asks`,
        question: t`May a mail load its pictures by itself?`,
        why: t`A picture tells the sender that you opened the mail.`,
        answers: answersOf(
          ['never', t`Never by itself`],
          ['answered', t`Once you have answered the sender`],
          ['always', t`Always`],
        ),
        proposed: 'never',
        unanswered: t`No answer by 18:00: never by itself.`,
      },
    ],
    long: {
      matterId: 'chain',
      who: t`The factory asks, on behalf of the agent that rebuilds the dependency chain of every repository`,
      question: t`Which of these four ways should the rebuilt chain take when two steps wait for each other and neither can start?`,
      why: t`Both steps were filed by different agents on the same day, each names the other as what it waits for, and nothing has moved since 12:41; the other nine steps go on. The older step rewrites the chain reader, the newer one adds a filter that needs the rewritten reader, and the reader in turn was told to wait until the filter exists so that it is not rewritten twice. Neither agent can see the other one, so neither will withdraw. The queue keeps both slots reserved, which also holds back three smaller changes behind them that have nothing to do with either of the two steps.`,
      answers: answersOf(
        [
          'older',
          t`Start the older of the two and let the newer one wait until the older one is live`,
        ],
        ['join', t`Join both into one change with one review and one deploy`],
        ['ask', t`Ask the two agents to agree between themselves and report which one goes first`],
        ['stop', t`Stop both and file them again once the plan says which one leads`],
      ),
      proposed: 'older',
      unanswered: t`No answer: after 12 hours the older one starts and the newer one waits.`,
    },
  }
}

const said = (matter: Matter, answer: QuestionAnswer): string =>
  'text' in answer
    ? answer.text
    : (matter.answers.find((a) => a.value === answer.value)?.label ?? answer.value)

/** Several matters over a composer: each one answered leaves its line in the talk above. */
function Docked(): ReactElement {
  const { t } = useLingui()
  const { pair } = useMatters()
  const [lines, setLines] = useState<readonly { id: string; answer: string }[]>([])
  const [at, setAt] = useState(1)
  const open = pair.filter((m) => !lines.some((l) => l.id === m.matterId))
  const current = Math.min(at, open.length)
  const matter = open[current - 1]
  return (
    <div className="flex max-w-3xl flex-col gap-2">
      {lines.map((line) => {
        const done = pair.find((m) => m.matterId === line.id)
        return (
          done && <QuestionCard key={line.id} {...done} answered={line.answer} onAnswer={unwired} />
        )
      })}
      {matter !== undefined && (
        <QuestionCard
          {...matter}
          step={{ current, total: open.length, onStep: setAt }}
          onAnswer={(answer) =>
            setLines((before) => [...before, { id: matter.matterId, answer: said(matter, answer) }])
          }
          onLater={unwired}
        />
      )}
      <Composer aria-label={t`Message`} placeholder={t`Message`} onSend={unwired} />
    </div>
  )
}

/** One card that answers: `fails` rejects the send, so the card says it did not arrive. */
function One({ matter, fails = false }: { matter: Matter; fails?: boolean }): ReactElement {
  const [answered, setAnswered] = useState<string>()
  return (
    <div className="max-w-3xl">
      <QuestionCard
        {...matter}
        answered={answered}
        onAnswer={
          fails
            ? () => Promise.reject(new Error('offline'))
            : (answer) => setAnswered(said(matter, answer))
        }
        onLater={unwired}
      />
    </div>
  )
}

/** A card the app unmounts: the route keeps the typed words per matter and gives them back. */
function Folded({ matter }: { matter: Matter }): ReactElement {
  const { t } = useLingui()
  const [folded, setFolded] = useState(false)
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({})
  return (
    <div className="flex max-w-3xl flex-col items-start gap-2">
      <Button variant="ghost" onClick={() => setFolded((before) => !before)}>
        {folded ? <Eye /> : <EyeOff />}
        {folded ? t`Show the question` : t`Fold the question away`}
      </Button>
      {!folded && (
        <QuestionCard
          {...matter}
          defaultOwnText={drafts[matter.matterId]}
          onDraftChange={(text) => setDrafts((before) => ({ ...before, [matter.matterId]: text }))}
          onAnswer={unwired}
        />
      )}
    </div>
  )
}

function QuestionRoute(): ReactElement {
  const { t } = useLingui()
  const { pair, long } = useMatters()
  return (
    <Page area="kit-question">
      <Section
        title={t`Docked over a composer`}
        summary={t`Two matters are stepped through. Inside a card, keys 1 to 4 pick an answer and Enter sends it; each answered one leaves a thin line in the talk.`}
      >
        <Docked />
      </Section>
      <Section
        title={t`Four long answers`}
        summary={t`A long reason folds to two lines; long answers wrap and none is cut.`}
      >
        <One matter={long} />
      </Section>
      <Section
        title={t`A draft the app keeps`}
        summary={t`Typed words are still there after the card is folded away and shown again.`}
      >
        <Folded matter={pair[0]} />
      </Section>
      <Section
        title={t`An answer that does not arrive`}
        summary={t`The pick stays and can be sent again.`}
      >
        <One matter={pair[1]} fails />
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/question')({
  staticData: { title: label(msg`Question card`) },
  component: QuestionRoute,
})
