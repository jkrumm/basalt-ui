// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:ai-card
import { useCompletion } from '@ai-sdk/react' // basalt-agent-allow: one completion, no thread
import { DataPanel } from 'basalt-ui/cards'
import { Markdown } from 'basalt-ui/content'
import { ScrollArea } from 'basalt-ui/ui/scroll-area'
import { useEffect } from 'react'

export function AiCard({ api, prompt }: { api: string; prompt: string }) {
  const { completion, complete, stop, isLoading, error } = useCompletion({ api })
  useEffect(() => {
    void complete(prompt)
    return stop // unmount or a new prompt ends the request
  }, [complete, prompt, stop])
  const phase = error
    ? { tag: 'error' as const, message: error.message }
    : completion
      ? 'ready'
      : 'loading'
  return (
    <DataPanel
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      title="Summary"
      phase={phase}
      bodySize={{ height: 160 }}
      body={() => (
        // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
        <ScrollArea aria-label="Summary" className="max-h-64">
          <div
            data-state={isLoading ? 'streaming' : 'settled'}
            aria-busy={isLoading}
            className="px-(--basalt-card-edge)"
          >
            <Markdown contentTrust="untrusted" streaming={isLoading}>
              {completion}
            </Markdown>
          </div>
        </ScrollArea>
      )}
    />
  )
}
// #endregion
