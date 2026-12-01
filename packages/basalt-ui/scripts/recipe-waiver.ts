/**
 * The playground declares five languages, so its recipe and example files waive the literal-text guards
 * line by line. A reader's app has its own gate: the printed code carries no waiver.
 */
export const PLAYGROUND_WAIVER = /oxlint-disable-next-line .*-- recipe code the package docs print/
