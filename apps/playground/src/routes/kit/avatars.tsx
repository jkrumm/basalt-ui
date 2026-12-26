import { useLingui } from '@lingui/react/macro'
import { msg } from '@lingui/core/macro'
import { navTarget } from 'basalt-ui/router'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { Page, Section } from 'basalt-ui/page'
import { Avatar, AvatarStack } from 'basalt-ui/ui/avatar'
import { Badge } from 'basalt-ui/ui/badge'
import { Card } from 'basalt-ui/ui/card'
import { EntityChip, EntityTitle } from 'basalt-ui/ui/entity'
import { Building2, Users } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'
import { label } from '../../demo/i18n'
import { AVATAR_LITERALS as LIT } from '../../demo/untranslated'
import { unwired } from '../../demo/unwired'

const SIZES = ['xs', 'sm', 'md', 'lg'] as const

/** A one-pixel grey square: a loaded image needs no network on a page that is shot offline. */
const PICTURE =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'><rect width='48' height='48' fill='%23888'/><circle cx='24' cy='19' r='8' fill='%23ccc'/><rect x='10' y='30' width='28' height='18' rx='9' fill='%23ccc'/></svg>"

const PEOPLE = [
  { name: 'Ada Lovelace' },
  { name: 'Alan Turing', src: PICTURE },
  { name: 'Grace Hopper' },
  { name: 'Edsger Dijkstra' },
  { name: 'Barbara Liskov' },
  { name: 'Donald Knuth' },
]

function Row({ caption, children }: { caption: string; children: ReactNode }): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <span className="w-32 shrink-0 text-xs text-muted-foreground">{caption}</span>
      <div className="flex flex-wrap items-center gap-4">{children}</div>
    </div>
  )
}

function AvatarsRoute(): ReactElement {
  const { t } = useLingui()
  return (
    <Page area="kit-avatars">
      <Section
        title={LIT.partAvatar}
        summary={t`Initials, an icon or an image, in a circle for a person and a rounded square for an object. 16 px in a table cell up to 48 px in a record header.`}
      >
        <Card>
          <div className="flex flex-col gap-3">
            <Row caption={t`Person, initials`}>
              {SIZES.map((size) => (
                <Avatar key={size} name={LIT.ada} size={size} />
              ))}
            </Row>
            <Row caption={t`Person, image`}>
              {SIZES.map((size) => (
                <Avatar key={size} name={LIT.alan} size={size} src={PICTURE} />
              ))}
            </Row>
            <Row caption={t`Object, initials`}>
              {SIZES.map((size) => (
                <Avatar key={size} name={LIT.acme} size={size} shape="object" />
              ))}
            </Row>
            <Row caption={t`Object, icon`}>
              {SIZES.map((size) => (
                <Avatar key={size} name={LIT.acme} size={size} shape="object" icon={Building2} />
              ))}
            </Row>
            <Row caption={t`Tints, from the name`}>
              {['Ada', 'Alan', 'Grace', 'Edsger', 'Barbara', 'Donald', 'Ken', 'Margaret'].map(
                (name) => (
                  <Avatar key={name} name={name} />
                ),
              )}
            </Row>
            <Row caption={t`Image fails`}>
              <Avatar name={LIT.ada} src="/missing-avatar.png" size="lg" />
            </Row>
          </div>
        </Card>
      </Section>
      <Section
        title={LIT.partStack}
        summary={t`Overlapping faces ringed in the ground they sit on, with a +N for the rest.`}
      >
        <Card>
          <div className="flex flex-col gap-3">
            {SIZES.map((size) => (
              <Row key={size} caption={t`Size ${size}`}>
                <AvatarStack label={t`Assignees`} people={PEOPLE} size={size} />
                <AvatarStack
                  label={t`Teams`}
                  people={PEOPLE.slice(0, 3)}
                  size={size}
                  shape="object"
                  ground="surface"
                />
              </Row>
            ))}
          </div>
        </Card>
      </Section>
      <Section
        title={LIT.partTitle}
        summary={t`A face, a title, a muted line and trailing tags; inline text or a heading, optionally a link.`}
      >
        <Card>
          <div className="flex flex-col gap-4">
            <EntityTitle
              level={2}
              size="lg"
              title={LIT.acmeIndustries}
              subtitle={LIT.acmeDomain}
              avatar={{ shape: 'object', icon: Building2 }}
              tags={
                <>
                  <Badge tone="good">{t`Customer`}</Badge>
                  <Badge tone="info">{LIT.emea}</Badge>
                </>
              }
            />
            <EntityTitle
              size="md"
              title={LIT.ada}
              subtitle={LIT.adaRole}
              avatar={{ src: PICTURE }}
              href={navTarget(linkOptions({ to: '/overview' }))}
            />
            <EntityTitle size="sm" title={LIT.alan} avatar={{}} />
            <div className="w-56">
              <EntityTitle
                size="md"
                title={LIT.longName}
                subtitle={LIT.longDomain}
                avatar={{ shape: 'object' }}
                tags={<Badge tone="warn">{t`Lead`}</Badge>}
              />
            </div>
          </div>
        </Card>
      </Section>
      <Section
        title={LIT.partChip}
        summary={t`A record as a pill, linked, with a remove button that appears on hover and focus.`}
      >
        <Card>
          <div className="flex flex-wrap items-center gap-2">
            <EntityChip
              label={LIT.acmeIndustries}
              href={navTarget(linkOptions({ to: '/overview' }))}
              avatar={{ shape: 'object', icon: Building2 }}
              onRemove={unwired}
            />
            <EntityChip
              label={LIT.ada}
              href={navTarget(linkOptions({ to: '/overview' }))}
              avatar={{}}
              onRemove={unwired}
            />
            <EntityChip label={LIT.platformTeam} avatar={{ shape: 'object', icon: Users }} />
            <EntityChip label={t`No face`} href={navTarget(linkOptions({ to: '/overview' }))} />
          </div>
        </Card>
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/avatars')({
  staticData: { title: label(msg`Avatars`) },
  component: AvatarsRoute,
})
