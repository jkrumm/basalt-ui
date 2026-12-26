import { Composer, Message, ModelPicker, ReasoningTrace } from "basalt-ui/ai";
import {
  DateStepper,
  FormField,
  FormRow,
  FormSection,
  Stepper,
  useLocalControl,
} from "basalt-ui/controls";
import { useAppForm } from "basalt-ui/form";
import { Facts, PropertyList, Section } from "basalt-ui/page";
import { Badge } from "basalt-ui/ui/badge";
import { Input } from "basalt-ui/ui/input";
import { NumberField } from "basalt-ui/ui/number-field";
import { Select } from "basalt-ui/ui/select";
import { Switch } from "basalt-ui/ui/switch";
import { useState } from "react";
import type { ReactElement } from "react";
import { AREA_PREVIEWS } from "../../components/components-lab/words";
import { ACCOUNTS, TODAY } from "../../components/hand/data";
import { Tile } from "./tile";
import type { PartLinks } from "./tile";

type Preview = { wide?: boolean; bare?: boolean; body: () => ReactElement };
export type AppArea = "page" | "controls" | "form" | "ai";

const ACCOUNT = ACCOUNTS[0];
const ACCOUNT_NAME = ACCOUNT?.name ?? "";

function Properties(): ReactElement {
  const [owner, setOwner] = useState(ACCOUNT?.owner ?? "");
  const [seats, setSeats] = useState(ACCOUNT?.seatsBought ?? 0);
  return (
    <PropertyList
      rows={[
        {
          id: "owner",
          kind: "text",
          label: "Owner",
          value: owner,
          autoComplete: "off",
          onCommit: setOwner,
        },
        {
          id: "seats",
          kind: "number",
          label: "Seats",
          value: seats,
          min: 1,
          max: 1000,
          onCommit: (n) => setSeats(n ?? 0),
        },
        { id: "plan", label: "Plan", value: ACCOUNT?.plan ?? "" },
      ]}
    />
  );
}

function Rows(): ReactElement {
  const first = useLocalControl("Ada Lindqvist");
  const email = useLocalControl("ada@example.com");
  return (
    <FormRow legend="Contact">
      <FormField label="Name" control={first}>
        {(bind) => <Input {...bind} autoComplete="off" />}
      </FormField>
      <FormField label="Email" control={email}>
        {(bind) => <Input {...bind} type="email" autoComplete="off" />}
      </FormField>
    </FormRow>
  );
}

function Settings(): ReactElement {
  const digest = useLocalControl(true);
  const seats = useLocalControl(24);
  return (
    <FormSection title="Workspace" description="Changes apply at once.">
      <FormField label="Weekly digest" layout="row" control={digest}>
        {(bind) => <Switch {...bind} />}
      </FormField>
      <FormField label="Seats" layout="row" control={seats}>
        {(bind) => <NumberField {...bind} min={1} />}
      </FormField>
    </FormSection>
  );
}

function Steps(): ReactElement {
  const [step, setStep] = useState(2);
  return (
    <Stepper
      aria-label="Onboarding"
      step={step}
      onStepChange={setStep}
      steps={[{ label: "Account" }, { label: "Plan" }, { label: "Invite" }, { label: "Review" }]}
      className="w-full"
    />
  );
}

function Week(): ReactElement {
  const [day, setDay] = useState("");
  return (
    <DateStepper
      label="Report week"
      unit="week"
      value={day}
      onValueChange={setDay}
      now={TODAY}
      showDate
    />
  );
}

function Invite(): ReactElement {
  const [sent, setSent] = useState("");
  const form = useAppForm({
    defaultValues: { email: "", role: "member" },
    onSubmit: ({ value }) => setSent(value.email),
  });
  return (
    <form.AppForm>
      <form.Form>
        <form.AppField
          name="email"
          validators={{
            onDynamic: ({ value }) => (value.includes("@") ? undefined : "Enter an email address"),
          }}
        >
          {(f) => (
            <f.FormField label="Email" required>
              {(bind) => <Input {...bind} type="email" autoComplete="off" />}
            </f.FormField>
          )}
        </form.AppField>
        <form.AppField name="role">
          {(f) => (
            <f.FormField label="Role">
              {(bind) => (
                <Select
                  {...bind}
                  options={[
                    { value: "admin", label: "Admin" },
                    { value: "member", label: "Member" },
                  ]}
                />
              )}
            </f.FormField>
          )}
        </form.AppField>
        <form.Footer actions={[{ label: "Send invite", primary: true }]} />
        {sent !== "" && <Badge tone="good">{`Invited ${sent}`}</Badge>}
      </form.Form>
    </form.AppForm>
  );
}

function Thread(): ReactElement {
  return (
    <div className="flex flex-col gap-3">
      <Message from="user">Which accounts renew this month?</Message>
      <Message from="assistant" actions={[{ kind: "copy", text: "Three accounts renew." }]}>
        <p className="text-sm">
          Three renew. {ACCOUNT_NAME} is the largest, and its health is good.
        </p>
      </Message>
    </div>
  );
}

function Prompt(): ReactElement {
  const [last, setLast] = useState("");
  return (
    <div className="flex flex-col gap-2">
      <Composer
        aria-label="Message"
        placeholder="Ask about your accounts"
        onSend={(message) => setLast(message.text)}
      />
      {last !== "" && <p className="text-sm text-muted-foreground">Sent: {last}</p>}
    </div>
  );
}

function Models(): ReactElement {
  const [model, setModel] = useState<string | null>("fast");
  return (
    <ModelPicker
      aria-label="Model"
      value={model}
      onValueChange={setModel}
      options={[
        {
          label: "General",
          options: [
            { value: "fast", label: "Fast" },
            { value: "deep", label: "Deep" },
          ],
        },
      ]}
    />
  );
}

export const PREVIEWS: Record<(typeof AREA_PREVIEWS)[AppArea][number], Preview> = {
  Section: {
    wide: true,
    body: () => (
      <Section title="Renewals" summary="3 this month">
        <p className="text-sm text-muted-foreground">
          {ACCOUNT_NAME} renews first. The section holds a heading, its summary and a body.
        </p>
      </Section>
    ),
  },
  PropertyList: { wide: true, body: () => <Properties /> },
  Facts: {
    wide: true,
    body: () => (
      <Facts
        rows={[
          { label: "Domain", value: ACCOUNT?.domain ?? "" },
          { label: "Plan", value: ACCOUNT?.plan ?? "" },
          { label: "Owner", value: ACCOUNT?.owner ?? "" },
          { label: "Seats", value: String(ACCOUNT?.seats ?? 0) },
        ]}
      />
    ),
  },
  FormRow: { wide: true, body: () => <Rows /> },
  FormSection: { wide: true, bare: true, body: () => <Settings /> },
  Stepper: { wide: true, body: () => <Steps /> },
  DateStepper: { wide: true, body: () => <Week /> },
  useAppForm: { wide: true, body: () => <Invite /> },
  Message: { wide: true, body: () => <Thread /> },
  Composer: { wide: true, body: () => <Prompt /> },
  ModelPicker: { body: () => <Models /> },
  ReasoningTrace: {
    body: () => (
      <ReasoningTrace
        steps={[
          { kind: "reasoning", text: "Look up renewals in the next 30 days." },
          {
            kind: "tool",
            view: { state: "done", name: "listRenewals", args: { days: 30 }, result: { count: 3 } },
          },
        ]}
      />
    ),
  },
};

/** The live parts of one app area, at their real size. */
export function AppWall({ area, links }: { area: AppArea; links: PartLinks }): ReactElement {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-4 @regular:grid-cols-2">
        {AREA_PREVIEWS[area].map((name) => {
          const { body: Body, ...tile } = PREVIEWS[name];
          return (
            <Tile key={name} name={name} links={links} {...tile}>
              <Body />
            </Tile>
          );
        })}
      </div>
    </div>
  );
}
