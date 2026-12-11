import { Badge, CountBadge, DeltaBadge } from "basalt-ui/ui/badge";
import { Button } from "basalt-ui/ui/button";
import { Input } from "basalt-ui/ui/input";
import { Kbd } from "basalt-ui/ui/kbd";
import { Progress } from "basalt-ui/ui/progress";
import { Status } from "basalt-ui/ui/status";
import type { ReactElement } from "react";

/** The base parts that need no script, rendered to HTML at build time. */
export function BaseSample(): ReactElement {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary">Save</Button>
        <Button>Cancel</Button>
        <Button variant="ghost">Duplicate</Button>
        <Button variant="danger">Delete</Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone="accent">Contacted</Badge>
        <CountBadge count={12} />
        <DeltaBadge value="+8%" polarity="up-good" label="vs last week" />
        <Status tone="good">Healthy</Status>
        <Status tone="warn">Degraded</Status>
        <span className="flex items-center gap-1">
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </span>
      </div>
      <div className="flex max-w-sm flex-col gap-3">
        <Input aria-label="Service name" placeholder="Service name" />
        <Progress aria-label="Upload" value={64} />
      </div>
    </div>
  );
}
