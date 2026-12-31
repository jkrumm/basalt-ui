import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The strings `./content` and `./ai` print themselves. A code block's copy button reads
 * `common.copy`, and `common.copied` is announced once it worked. `ai.toolRunning`, `ai.toolAwaitingApproval` and
 * `ai.toolDenied` are the status words of a tool row (pending and running share the first; done
 * and error print no word of their own). `ai.approve` and `ai.deny` are the buttons of an
 * `ApprovalCard` and `ai.approved` its result line, beside `ai.toolDenied`. The `ai.question*` keys are a
 * `QuestionCard`: the mark on the proposed answer, the own-words row, its buttons, the stepper over
 * several matters and the line for an answer that did not arrive. `ai.toolArguments` and `ai.toolResult` name the two blocks
 * an opened tool step shows, `ai.toolShowAll` lifts a block's cap and `ai.toolWaiting` stands for a
 * result still to come; `ai.toolRetry` is the button of a failed step. `ai.steps` labels a folded reasoning trace that used
 * tools: the tool count, then the seconds the turn took when this client watched it run;
 * `ai.stepsFailed` is the same line when some failed: the tool count, the failed count, the seconds.
 * `ai.reasoned` labels one that used none, and `ai.thinking` one still running.
 * `ai.blockUnavailable` is the quiet line a catalog `Block` prints in place of a spec it rejected or
 * a render that threw. The `ai.composer*` keys name the composer's controls, `ai.mentions` its
 * mention list, `ai.modelsSelected` the model picker's count footer, `ai.models` its trigger when several are chosen, and `ai.action*` the message
 * actions. `ai.conversationNew` is the button of a `Conversation` that leads down to what arrived
 * while the reader was higher up, `ai.conversationLatest` names it when nothing did, and
 * `ai.conversationNewLine` is the line before what is new where the app gives no `newLabel`.
 */
export type AiMessages = Record<
  | 'ai.toolRunning'
  | 'ai.toolAwaitingApproval'
  | 'ai.toolDenied'
  | 'ai.toolArguments'
  | 'ai.toolResult'
  | 'ai.toolShowAll'
  | 'ai.toolWaiting'
  | 'ai.toolRetry'
  | 'ai.approve'
  | 'ai.deny'
  | 'ai.approved'
  | 'ai.questionProposed'
  | 'ai.questionOwn'
  | 'ai.questionAnswer'
  | 'ai.questionLater'
  | 'ai.questionPrevious'
  | 'ai.questionNext'
  | 'ai.questionFailed'
  | 'ai.blockUnavailable'
  | 'ai.thinking'
  | 'ai.composerSend'
  | 'ai.composerStop'
  | 'ai.composerAdd'
  | 'ai.composerAttach'
  | 'ai.composerMention'
  | 'ai.composerFiles'
  | 'ai.composerRemoveFile'
  | 'ai.composerUploading'
  | 'ai.composerFailed'
  | 'ai.composerAbout'
  | 'ai.mentions'
  | 'ai.modelSearch'
  | 'ai.actions'
  | 'ai.actionCopy'
  | 'ai.actionRegenerate'
  | 'ai.actionGood'
  | 'ai.actionBad'
  | 'ai.conversationLatest'
  | 'ai.conversationNewLine'
  | 'ai.conversationTurns',
  string
> &
  Record<'ai.conversationNew', (f: Format, n: number) => string> &
  Record<'ai.questionStep', (f: Format, current: number, total: number) => string> &
  Record<'ai.steps', (f: Format, n: number, seconds?: number) => string> &
  Record<'ai.stepsFailed', (f: Format, n: number, failed: number, seconds?: number) => string> &
  Record<'ai.reasoned', (f: Format, seconds?: number) => string> &
  Record<'ai.modelsSelected' | 'ai.models', (f: Format, n: number) => string>

const took = (f: Format, seconds: number | undefined): string =>
  seconds === undefined ? '' : ` · ${f.number(seconds)} s`

export const ai = {
  'ai.toolRunning': 'Running',
  'ai.toolAwaitingApproval': 'Awaiting approval',
  'ai.toolDenied': 'Denied',
  'ai.toolArguments': 'Arguments',
  'ai.toolResult': 'Result',
  'ai.toolShowAll': 'Show all',
  'ai.toolWaiting': 'Waiting for result…',
  'ai.toolRetry': 'Retry',
  'ai.approve': 'Approve',
  'ai.deny': 'Deny',
  'ai.approved': 'Approved',
  'ai.questionProposed': 'proposed',
  'ai.questionOwn': 'In your own words',
  'ai.questionAnswer': 'Answer',
  'ai.questionLater': 'Not now',
  'ai.questionPrevious': 'Previous question',
  'ai.questionNext': 'Next question',
  'ai.questionStep': (f, current, total) => `${f.number(current)} of ${f.number(total)}`,
  'ai.questionFailed': 'The answer did not arrive. Try again.',
  'ai.blockUnavailable': 'This could not be displayed.',
  'ai.steps': (f, n, seconds) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'tool' : 'tools'} used${took(f, seconds)}`,
  'ai.stepsFailed': (f, n, failed, seconds) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'tool' : 'tools'} used, ${f.number(failed)} failed${took(f, seconds)}`,
  'ai.reasoned': (f, seconds) => `Reasoned${took(f, seconds)}`,
  'ai.thinking': 'Thinking',
  'ai.composerSend': 'Send',
  'ai.composerStop': 'Stop',
  'ai.composerAdd': 'Add',
  'ai.composerAttach': 'Attach files',
  'ai.composerMention': 'Mention',
  'ai.composerFiles': 'Attached files',
  'ai.composerRemoveFile': 'Remove',
  'ai.composerUploading': 'Uploading…',
  'ai.composerFailed': 'Failed',
  'ai.composerAbout': 'About',
  'ai.mentions': 'Mentions',
  'ai.modelSearch': 'Search models',
  'ai.modelsSelected': (f, n) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'model' : 'models'} selected`,
  'ai.models': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'model' : 'models'}`,
  'ai.actions': 'Message actions',
  'ai.actionCopy': 'message',
  'ai.actionRegenerate': 'Regenerate',
  'ai.actionGood': 'Good response',
  'ai.actionBad': 'Bad response',
  'ai.conversationLatest': 'Latest messages',
  'ai.conversationNewLine': 'New',
  'ai.conversationTurns': 'Turns',
  'ai.conversationNew': (f, n) => `${f.number(n)} new`,
} satisfies Partial<BasaltMessages>
