"use client";

import { useState } from "react";
import { Camera, Mail, Map, Trash2 } from "lucide-react";
import { SiteShell } from "@/components/layout/SiteShell";
import {
  Button, Card, CardTitle, CategoryIcon, EmptyState, ErrorMessage, Input,
  LoadingState, Modal, StatusBadge,
} from "@/components/ui";
import { CATEGORY_OPTIONS, STATUS_META } from "@/lib/constants";
import type { ReportStatus } from "@/types";

const colours = [
  ["Ink", "bg-ink"], ["Cone Orange", "bg-cone"], ["Paper", "bg-paper border border-line"],
  ["Line", "bg-line"], ["Muted", "bg-muted"], ["Link", "bg-link"],
];

export default function DesignSystemPage() {
  const [open, setOpen] = useState(false);
  return (
    <SiteShell>
      <div className="container-page space-y-6 py-10">
        <h1 className="text-h1">Styles & reusable components</h1>

        <Card>
          <CardTitle>Colour</CardTitle>
          <div className="mt-4 grid grid-cols-3 gap-4 sm:grid-cols-6">
            {colours.map(([name, cls]) => (
              <div key={name}><div className={`h-16 rounded-lg ${cls}`} /><p className="mt-2 text-small">{name}</p></div>
            ))}
          </div>
        </Card>

        <Card>
          <CardTitle>Status badges</CardTitle>
          <div className="mt-4 flex flex-wrap gap-3">
            {(Object.keys(STATUS_META) as ReportStatus[]).map((s) => <StatusBadge key={s} status={s} />)}
          </div>
        </Card>

        <Card>
          <CardTitle>Buttons</CardTitle>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button leftIcon={<Camera className="size-4" />}>Report an Issue</Button>
            <Button variant="secondary">Login</Button>
            <Button variant="outline" leftIcon={<Map className="size-4" />}>Explore Reports</Button>
            <Button variant="ghost">Cancel</Button>
            <Button variant="success">Approve Completion</Button>
            <Button variant="danger">Reject</Button>
            <Button variant="dangerOutline" leftIcon={<Trash2 className="size-4" />}>Remove Photo</Button>
            <Button disabled>Submit Report</Button>
            <Button loading>Saving</Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="lg">Large</Button>
            <Button variant="secondary">Default</Button>
            <Button variant="secondary" size="sm">Small</Button>
            <Button variant="secondary" size="xs">Extra small</Button>
          </div>
        </Card>

        <Card>
          <CardTitle>Form controls</CardTitle>
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            <Input label="Default" icon={Mail} placeholder="you@example.com" />
            <Input label="Error" icon={Mail} defaultValue="rana@" error="Enter a valid email address" />
            <Input label="Disabled" disabled defaultValue="Read only value" />
            <Input label="Password" type="password" defaultValue="password1" hint="Use 8+ characters with at least one number." />
          </div>
        </Card>

        <Card>
          <CardTitle>Issue categories</CardTitle>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORY_OPTIONS.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-xl border border-line p-4">
                <CategoryIcon category={c.id} />
                <div><p className="text-sm font-semibold">{c.label}</p><p className="text-small font-normal text-muted">{c.description}</p></div>
              </div>
            ))}
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card padding="none"><EmptyState title="You haven't reported anything yet" description="Spotted a pothole, a dead streetlight or a leak? It takes about a minute to report it.">
            <Button leftIcon={<Camera className="size-4" />}>Report an Issue</Button>
            <Button variant="outline">Explore Reports</Button>
          </EmptyState></Card>
          <Card><LoadingState label="Loading reports…" rows={3} /></Card>
          <Card><ErrorMessage title="Upload failed" message="Photo is larger than 10 MB. Try a smaller one." onRetry={() => {}} /></Card>
        </div>

        <Card>
          <CardTitle>Modal</CardTitle>
          <Button className="mt-4" variant="secondary" onClick={() => setOpen(true)}>Open modal</Button>
          <Modal
            open={open} onClose={() => setOpen(false)} size="sm"
            title="Discard this report?"
            description="Your photo, description and pin will be lost. This can't be undone."
            footer={<><Button variant="outline" onClick={() => setOpen(false)}>Keep Editing</Button><Button variant="danger" onClick={() => setOpen(false)}>Discard</Button></>}
          />
        </Card>
      </div>
    </SiteShell>
  );
}
