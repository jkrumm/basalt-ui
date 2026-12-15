import { Stepper } from "basalt-ui/controls";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "basalt-ui/ui/accordion";
import { Alert } from "basalt-ui/ui/alert";
import { Badge } from "basalt-ui/ui/badge";
import { Button } from "basalt-ui/ui/button";
import { CheckboxGroup } from "basalt-ui/ui/checkbox";
import { Combobox } from "basalt-ui/ui/combobox";
import { DatePicker, DateRangePicker } from "basalt-ui/ui/date-picker";
import { Dialog, DialogContent, DialogTrigger } from "basalt-ui/ui/dialog";
import { Field } from "basalt-ui/ui/field";
import { FileUpload } from "basalt-ui/ui/file-upload";
import { InfoHint } from "basalt-ui/ui/info-hint";
import { Input } from "basalt-ui/ui/input";
import { Kbd } from "basalt-ui/ui/kbd";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "basalt-ui/ui/menu";
import { Meter } from "basalt-ui/ui/meter";
import { NumberField } from "basalt-ui/ui/number-field";
import { Popover, PopoverContent, PopoverTrigger } from "basalt-ui/ui/popover";
import { Progress } from "basalt-ui/ui/progress";
import { RadioGroup } from "basalt-ui/ui/radio-group";
import { Segmented } from "basalt-ui/ui/segmented";
import { Select } from "basalt-ui/ui/select";
import { Sheet, SheetContent, SheetTrigger } from "basalt-ui/ui/sheet";
import { Skeleton } from "basalt-ui/ui/skeleton";
import { Slider } from "basalt-ui/ui/slider";
import { Status } from "basalt-ui/ui/status";
import { SwatchPicker } from "basalt-ui/ui/swatch-picker";
import { Switch } from "basalt-ui/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "basalt-ui/ui/tabs";
import { Textarea } from "basalt-ui/ui/textarea";
import { Tooltip } from "basalt-ui/ui/tooltip";
import { Ellipsis, Link2, Mail, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

const TILE = "m-0 flex flex-col overflow-hidden rounded-card border border-border bg-card";
const SPAN = {
  wide: "@wide:col-span-2",
  tall: "@wide:row-span-2",
} as const;

function Tile({
  name,
  span,
  fit,
  children,
}: {
  name: string;
  span?: keyof typeof SPAN;
  /** As tall as its content, for a tile that is one row. */
  fit?: boolean;
  children: ReactNode;
}): ReactElement {
  return (
    <figure className={span === undefined ? TILE : `${TILE} ${SPAN[span]}`}>
      <div
        className={
          fit === true
            ? "flex flex-col justify-start gap-3 p-5"
            : "flex min-h-40 flex-1 flex-col justify-start gap-3 p-5"
        }
      >
        {children}
      </div>
      <figcaption className="border-t border-border px-4 py-2 font-mono text-xs text-muted-foreground">
        {name}
      </figcaption>
    </figure>
  );
}

const PEOPLE = ["Mara Lindqvist", "Jonas Weber", "Priya Raman", "Tomás Ortega", "Aiko Tanaka"];
const ZONES = [
  "Europe/Berlin",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Tokyo",
  "Australia/Sydney",
];
const initials = (name: string): string =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("");

/** Invite a teammate: a field, a role, the send button, and the invites still open with their actions. */
function Invite(): ReactElement {
  return (
    <div className="flex w-full flex-col gap-4">
      <div className="grid grid-cols-1 gap-2 @regular:grid-cols-[3fr_2fr_auto]">
        <Input
          start={Mail}
          type="email"
          placeholder="name@company.com"
          aria-label="Email"
          autoComplete="off"
        />
        <Select
          aria-label="Role"
          defaultValue="member"
          options={[
            { value: "admin", label: "Admin" },
            { value: "member", label: "Member" },
            { value: "viewer", label: "Viewer" },
          ]}
        />
        <div className="flex gap-2">
          <Button variant="primary" className="flex-1">
            Send invite
          </Button>
          <Tooltip label="Copy invite link">
            <Button variant="secondary" shape="icon" aria-label="Copy invite link">
              <Link2 aria-hidden="true" />
            </Button>
          </Tooltip>
        </div>
      </div>
      <ul className="flex flex-col divide-y divide-border rounded-ctrl border border-border">
        {PEOPLE.slice(2).map((name, i) => (
          <li key={name} className="flex items-center gap-3 px-3 py-2 text-sm">
            <span className="grid size-7 place-items-center rounded-full bg-inset text-xs font-medium text-foreground">
              {initials(name)}
            </span>
            <span className="flex-1 text-foreground">{name}</span>
            {i === 0 ? <Badge tone="good">Joined</Badge> : <Badge tone="warn">Pending</Badge>}
            <Menu>
              <MenuTrigger
                render={
                  <Button
                    variant="ghost"
                    shape="icon"
                    size="sm"
                    aria-label={`Actions for ${name}`}
                  />
                }
              >
                <Ellipsis aria-hidden="true" />
              </MenuTrigger>
              <MenuContent aria-label={`Actions for ${name}`}>
                <MenuItem>Resend invite</MenuItem>
                <MenuItem>Make admin</MenuItem>
                <MenuSeparator />
                <MenuItem>Revoke</MenuItem>
              </MenuContent>
            </Menu>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Billing: monthly or yearly, and the price follows. */
function Billing(): ReactElement {
  const [cycle, setCycle] = useState<"month" | "year">("year");
  return (
    <div className="flex flex-col items-start gap-3">
      <Segmented<"month" | "year">
        aria-label="Billing cycle"
        value={cycle}
        onValueChange={setCycle}
        options={[
          { value: "month", label: "Monthly" },
          { value: "year", label: "Yearly" },
        ]}
      />
      <div className="flex items-baseline gap-2">
        <span className="font-head text-3xl font-semibold text-foreground tabular-nums">
          {cycle === "year" ? "€24" : "€29"}
        </span>
        <span className="text-sm text-muted-foreground">per seat a month</span>
      </div>
      {cycle === "year" ? (
        <Badge tone="good">Two months free</Badge>
      ) : (
        <Badge tone="neutral">Cancel any time</Badge>
      )}
    </div>
  );
}

/** A wall of live parts, each in a setting an app has: every one is the shipped part, working. */
type Density = "dense" | "normal" | "comfortable";

/**
 * One row of different controls at one height: the guides mark the control height they all share, at every density.
 */
function OneHeight(): ReactElement {
  return (
    <div className="relative grid grid-cols-1 items-center gap-2 @wide:grid-cols-[3fr_2fr_2fr_3fr_auto_auto] before:pointer-events-none before:absolute before:-inset-x-5 before:top-0 before:h-ctl before:border-y before:border-dashed before:border-faint">
      <Input
        start={Mail}
        type="email"
        placeholder="name@company.com"
        aria-label="Email"
        autoComplete="off"
      />
      <Select
        aria-label="Plan"
        defaultValue="business"
        options={[
          { value: "team", label: "Team" },
          { value: "business", label: "Business" },
          { value: "enterprise", label: "Enterprise" },
        ]}
      />
      <NumberField aria-label="Seats" defaultValue={24} min={1} />
      <DatePicker aria-label="Start date" />
      <Segmented<"month" | "year">
        aria-label="Billing cycle"
        defaultValue="year"
        options={[
          { value: "month", label: "Monthly" },
          { value: "year", label: "Yearly" },
        ]}
      />
      <Button variant="primary">Save</Button>
    </div>
  );
}

/**
 * The parts wall of /lab/hand: one look across every part. The density switch sets data-density on the wall, so
 * every part on it takes the new control and row height at once; the first tile lines six controls up on one height.
 */
export function PartsWall(): ReactElement {
  const [density, setDensity] = useState<Density>("dense");
  return (
    <div className="flex flex-col gap-4" data-density={density}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          One height, one radius, one ink. Change the density and every part follows.
        </p>
        <Segmented<Density>
          aria-label="Density"
          value={density}
          onValueChange={setDensity}
          options={[
            { value: "dense", label: "Dense" },
            { value: "normal", label: "Normal" },
            { value: "comfortable", label: "Comfortable" },
          ]}
        />
      </div>
      <Tile name="Input · Select · NumberField · DatePicker · Segmented · Button on one height" fit>
        <OneHeight />
      </Tile>
      <Wall />
    </div>
  );
}

function Wall(): ReactElement {
  return (
    <div className="grid grid-cols-1 gap-3 @regular:grid-cols-2 @wide:grid-flow-dense @wide:grid-cols-4">
      <Tile name="Input · Select · Tooltip · Menu · Badge" span="wide">
        <Invite />
      </Tile>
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
      <Tile name="Segmented · Badge">
        <Billing />
      </Tile>
      <Tile name="Tabs" span="wide">
        <Tabs defaultValue="invoices" className="w-full">
          <TabsList aria-label="Billing">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="invoices" count={3}>
              Invoices
            </TabsTrigger>
            <TabsTrigger value="usage">Usage</TabsTrigger>
          </TabsList>
          <TabsContent value="overview">
            <p className="mt-3 text-sm text-muted-foreground">
              Business plan, 38 seats, renews on 1 March.
            </p>
          </TabsContent>
          <TabsContent value="invoices">
            <ul className="mt-3 flex flex-col gap-1.5 text-sm">
              {[
                ["December", "€912", "good", "Paid"],
                ["November", "€912", "good", "Paid"],
                ["October", "€874", "warn", "Retried"],
              ].map(([month, sum, tone, label]) => (
                <li key={month} className="flex items-center justify-between gap-3">
                  <span className="text-foreground">{month}</span>
                  <span className="ms-auto text-muted-foreground tabular-nums">{sum}</span>
                  <Status tone={tone as "good" | "warn"}>{label ?? ""}</Status>
                </li>
              ))}
            </ul>
          </TabsContent>
          <TabsContent value="usage">
            <div className="mt-3">
              <Progress aria-label="Seats used" value={76} tone="accent" />
            </div>
          </TabsContent>
        </Tabs>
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
      <Tile name="Meter · InfoHint" span="wide">
        <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          API quota
          <InfoHint label="API quota">
            Requests across every key this month. It resets on the first.
          </InfoHint>
        </div>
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
      <Tile name="Combobox">
        <Field label="Time zone">
          <Combobox
            aria-label="Time zone"
            placeholder="Search zones"
            options={ZONES.map((z) => ({ value: z, label: z }))}
          />
        </Field>
      </Tile>
      <Tile name="DatePicker · DateRangePicker" span="wide">
        <div className="grid grid-cols-1 gap-3 @regular:grid-cols-2">
          <Field label="Renewal">
            <DatePicker aria-label="Renewal" defaultValue="2027-03-01" />
          </Field>
          <Field label="Report period">
            <DateRangePicker aria-label="Report period" />
          </Field>
        </div>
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
      <Tile name="Slider · NumberField">
        <Slider aria-label="Seats" defaultValue={40} max={100} showValue className="w-full" />
        <NumberField aria-label="Seats" defaultValue={24} min={1} max={500} />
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
            [
              "export",
              "Can we export everything?",
              "Accounts, invoices and events, as CSV or through the API.",
            ],
          ].map(([value, question, answer]) => (
            <AccordionItem key={value} value={value}>
              <AccordionTrigger>{question}</AccordionTrigger>
              <AccordionContent>{answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Tile>
      <Tile name="Alert · Dialog" span="wide">
        <Alert tone="warn" title="The card on file expires in 9 days">
          Update it before 24 December so the January invoice goes through.
        </Alert>
        <div className="flex gap-2">
          <Dialog>
            <DialogTrigger render={<Button variant="primary" />}>Update card</DialogTrigger>
            <DialogContent title="Update the card" form>
              <Field label="Card number">
                <Input
                  inputMode="numeric"
                  autoComplete="cc-number"
                  placeholder="4242 4242 4242 4242"
                />
              </Field>
              <Field label="Name on card">
                <Input autoComplete="cc-name" />
              </Field>
            </DialogContent>
          </Dialog>
          <Button variant="secondary">Remind me later</Button>
        </div>
      </Tile>
      <Tile name="Popover · CheckboxGroup">
        <Popover>
          <PopoverTrigger render={<Button variant="secondary" className="self-start" />}>
            <SlidersHorizontal aria-hidden="true" />
            Alerts
          </PopoverTrigger>
          <PopoverContent aria-label="Alerts">
            <CheckboxGroup
              variant="list"
              aria-label="Notify me about"
              defaultValue={["renewals", "churn"]}
              options={[
                { value: "renewals", label: "Renewals", description: "30 days ahead" },
                { value: "churn", label: "Churn risk", description: "Health under 45%" },
                { value: "payments", label: "Failed payments", description: "Within the hour" },
              ]}
            />
          </PopoverContent>
        </Popover>
        <p className="text-sm text-muted-foreground">Two of three alerts on.</p>
      </Tile>
      <Tile name="Sheet · Field">
        <Sheet>
          <SheetTrigger render={<Button variant="secondary" className="self-start" />}>
            Edit account
          </SheetTrigger>
          <SheetContent title="Northwind Freight">
            <div className="flex flex-col gap-3">
              <Field label="Name">
                <Input defaultValue="Northwind Freight" autoComplete="organization" />
              </Field>
              <Field label="Owner">
                <Select
                  aria-label="Owner"
                  defaultValue="Mara Lindqvist"
                  options={PEOPLE.map((p) => ({ value: p, label: p }))}
                />
              </Field>
            </div>
          </SheetContent>
        </Sheet>
        <p className="text-sm text-muted-foreground">
          Opens from the side, a sheet from the bottom on a phone.
        </p>
      </Tile>
      <Tile name="Textarea · Kbd" span="wide">
        <Field label="Note to the account team">
          <Textarea
            rows={3}
            autoComplete="off"
            defaultValue="Kestrel asked for SSO before the renewal. Can we pull it into this sprint?"
          />
        </Field>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Kbd>⌘</Kbd>
          <Kbd>Enter</Kbd>
          <span>to send</span>
        </div>
      </Tile>
      <Tile name="SwatchPicker">
        <Field label="Label color">
          <SwatchPicker
            aria-label="Label color"
            display="inline"
            value="brand"
            options={[
              { value: "neutral", label: "Grey" },
              { value: "brand", label: "Blue" },
              { value: "good", label: "Green" },
              { value: "warn", label: "Amber" },
              { value: "bad", label: "Red" },
              { value: "info", label: "Sky" },
            ]}
          />
        </Field>
      </Tile>
      <Tile name="FileUpload" span="wide">
        <FileUpload
          aria-label="Company logo"
          accept="image/png,image/svg+xml"
          maxSize={1_048_576}
          hint="PNG or SVG, up to 1 MB"
        />
      </Tile>
      <Tile name="Badge · Status · Kbd">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="good" dot>
            Paid
          </Badge>
          <Badge tone="warn" dot>
            Overdue
          </Badge>
          <Badge tone="info">Trial</Badge>
          <Status tone="bad">Degraded</Status>
        </div>
        <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
          {[
            ["Search", ["⌘", "K"]],
            ["New invoice", ["N"]],
            ["Go to accounts", ["G", "A"]],
          ].map(([label, keys]) => (
            <div key={String(label)} className="flex items-center justify-between gap-3">
              {label}
              <span className="flex gap-1">
                {(keys as string[]).map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </span>
            </div>
          ))}
        </div>
      </Tile>
      <Tile name="Skeleton · Progress">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
        <Progress aria-label="Importing accounts" value={64} tone="accent" />
        <p className="text-xs text-muted-foreground">Importing 1,240 accounts</p>
      </Tile>
    </div>
  );
}
