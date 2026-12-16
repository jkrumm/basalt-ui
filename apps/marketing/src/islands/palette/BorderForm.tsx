import { CheckboxGroup } from "basalt-ui/ui/checkbox";
import { Field } from "basalt-ui/ui/field";
import { Input } from "basalt-ui/ui/input";
import { NumberField } from "basalt-ui/ui/number-field";
import { Select } from "basalt-ui/ui/select";
import { Textarea } from "basalt-ui/ui/textarea";
import { Search } from "lucide-react";
import type { ReactElement } from "react";

/** One small settings form, the same for every input border on /lab/palette: the card's wrapper draws the shipped input border. */
export function BorderForm(): ReactElement {
  return (
    <div className="flex flex-col gap-3">
      <Input
        start={Search}
        placeholder="Search accounts"
        aria-label="Search accounts"
        autoComplete="off"
      />
      <Field label="Company">
        <Input defaultValue="Northwind Freight" autoComplete="organization" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Plan">
          <Select
            aria-label="Plan"
            defaultValue="business"
            options={[
              { value: "team", label: "Team" },
              { value: "business", label: "Business" },
              { value: "enterprise", label: "Enterprise" },
            ]}
          />
        </Field>
        <Field label="Seats">
          <NumberField aria-label="Seats" defaultValue={38} min={1} max={500} />
        </Field>
      </div>
      <Field label="Note">
        <Textarea rows={2} autoComplete="off" defaultValue="Renewal call on Thursday." />
      </Field>
      <CheckboxGroup
        variant="list"
        aria-label="Reports"
        defaultValue={["weekly"]}
        options={[{ value: "weekly", label: "Send the weekly report" }]}
      />
    </div>
  );
}
