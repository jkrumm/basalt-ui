import { Stepper } from "basalt-ui/controls";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "basalt-ui/ui/accordion";
import { Badge } from "basalt-ui/ui/badge";
import { Button } from "basalt-ui/ui/button";
import { CheckboxGroup } from "basalt-ui/ui/checkbox";
import { Input } from "basalt-ui/ui/input";
import { Kbd } from "basalt-ui/ui/kbd";
import { Meter } from "basalt-ui/ui/meter";
import { NumberField } from "basalt-ui/ui/number-field";
import { Progress } from "basalt-ui/ui/progress";
import { RadioGroup } from "basalt-ui/ui/radio-group";
import { Select } from "basalt-ui/ui/select";
import { Slider } from "basalt-ui/ui/slider";
import { Status } from "basalt-ui/ui/status";
import { Switch } from "basalt-ui/ui/switch";
import { Search } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

const TILE = "m-0 flex flex-col overflow-hidden rounded-card border border-border bg-card";

function Tile({
  name,
  span,
  children,
}: {
  name: string;
  span?: "tall" | "wide";
  children: ReactNode;
}): ReactElement {
  return (
    <figure
      className={
        span === "tall"
          ? `${TILE} @wide:row-span-2`
          : span === "wide"
            ? `${TILE} @wide:col-span-2`
            : TILE
      }
    >
      <div className="flex min-h-36 flex-1 items-center justify-center p-5">{children}</div>
      <figcaption className="border-t border-border px-4 py-2 font-mono text-xs text-muted-foreground">
        {name}
      </figcaption>
    </figure>
  );
}

const PEOPLE = ["Mara Lindqvist", "Jonas Weber", "Priya Raman", "Tomás Ortega", "Aiko Tanaka"];

/** A wall of live controls, one per tile: every one is the shipped part, working. */
export function PartsWall(): ReactElement {
  return (
    <div className="grid grid-cols-1 gap-3 @regular:grid-cols-2 @wide:grid-flow-dense @wide:grid-cols-4">
      <Tile name="RadioGroup" span="tall">
        <RadioGroup
          variant="card"
          defaultValue="business"
          aria-label="Plan"
          options={[
            { value: "team", label: "Team", description: "Up to 10 seats" },
            { value: "business", label: "Business", description: "SSO and audit log" },
            { value: "enterprise", label: "Enterprise", description: "Own region, support" },
          ]}
        />
      </Tile>
      <Tile name="Switch">
        <div className="flex w-full flex-col gap-3 text-sm">
          {[
            ["Weekly report", true],
            ["Slack alerts", true],
            ["Email digest", false],
          ].map(([label, on]) => (
            <label key={String(label)} className="flex items-center justify-between gap-3">
              {label}
              <Switch defaultChecked={Boolean(on)} />
            </label>
          ))}
        </div>
      </Tile>
      <Tile name="Accordion" span="tall">
        <Accordion defaultValue={["seats"]} className="w-full">
          {[
            [
              "seats",
              "How are seats counted?",
              "Every member with a login in the last 30 days counts as one seat.",
            ],
            [
              "plan",
              "Can we change plans?",
              "Any time. The new price starts with the next invoice.",
            ],
            ["data", "Where is our data?", "In one EU region, encrypted at rest."],
          ].map(([value, question, answer]) => (
            <AccordionItem key={value} value={value}>
              <AccordionTrigger>{question}</AccordionTrigger>
              <AccordionContent>{answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Tile>
      <Tile name="Slider and Progress">
        <div className="flex w-full flex-col gap-5">
          <Slider aria-label="Seats" defaultValue={40} max={100} showValue className="w-full" />
          <Progress aria-label="Import" value={72} tone="accent" />
        </div>
      </Tile>
      <Tile name="Badge and Status">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Badge tone="good" dot>
            Paid
          </Badge>
          <Badge tone="warn" dot>
            Overdue
          </Badge>
          <Badge tone="info">Trial</Badge>
          <Status tone="bad">Degraded</Status>
        </div>
      </Tile>
      <Tile name="Meter" span="wide">
        <Meter
          className="w-full"
          sentence="API quota at 78% of the monthly limit"
          value={78}
          max={100}
          format={(v: number) => `${v}%`}
          zones={[
            { to: 60, tone: "good", label: "Healthy" },
            { to: 90, tone: "warn", label: "Watch" },
            { to: 100, tone: "bad", label: "Over" },
          ]}
        />
      </Tile>
      <Tile name="Stepper" span="wide">
        <Stepper
          aria-label="Onboarding"
          step={2}
          steps={[
            { label: "Account" },
            { label: "Plan" },
            { label: "Invite" },
            { label: "Review" },
          ]}
          className="w-full"
        />
      </Tile>
      <Tile name="Avatar and Kbd">
        <div className="flex flex-col items-center gap-3">
          <div className="flex">
            {PEOPLE.map((name) => (
              <span
                key={name}
                className="-ms-2 grid size-9 place-items-center rounded-full border-2 border-card bg-inset text-xs font-medium text-foreground first:ms-0"
              >
                {name
                  .split(" ")
                  .map((part) => part[0])
                  .join("")}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </div>
        </div>
      </Tile>
      <Tile name="Input and NumberField" span="wide">
        <div className="flex w-full flex-col gap-2">
          <Input start={Search} placeholder="Search accounts" aria-label="Search accounts" />
          <NumberField aria-label="Seats" defaultValue={24} min={1} max={500} />
        </div>
      </Tile>
      <Tile name="CheckboxGroup">
        <CheckboxGroup
          variant="list"
          aria-label="Notify me about"
          defaultValue={["renewals", "churn"]}
          className="w-full"
          options={[
            { value: "renewals", label: "Renewals", description: "30 days ahead" },
            { value: "churn", label: "Churn risk", description: "Health under 45%" },
            { value: "payments", label: "Failed payments", description: "Within the hour" },
          ]}
        />
      </Tile>
      <Tile name="Select and Button">
        <div className="flex w-full flex-col gap-2">
          <Select
            aria-label="Owner"
            defaultValue="Mara Lindqvist"
            options={PEOPLE.map((p) => ({ value: p, label: p }))}
          />
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1">
              Invite
            </Button>
            <Button variant="secondary" className="flex-1">
              Cancel
            </Button>
          </div>
        </div>
      </Tile>
    </div>
  );
}
