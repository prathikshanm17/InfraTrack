"use client";

import * as React from "react";
import {
  ClipboardList,
  Inbox,
  LayoutDashboard,
  MapPin,
  Plus,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/shared/AppShell";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ImageUploader } from "@/components/shared/ImageUploader";
import { IssueMap } from "@/components/shared/IssueMap";
import { MapPicker } from "@/components/shared/MapPicker";
import { PageHeader } from "@/components/shared/PageHeader";
import { PhotoGallery } from "@/components/shared/PhotoGallery";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { SlaIndicator } from "@/components/shared/SlaIndicator";
import { StatCard } from "@/components/shared/StatCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { StatusTimeline } from "@/components/shared/StatusTimeline";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CATEGORY_LABELS } from "@/lib/status";
import type {
  AssetCategory,
  ComplaintPriority,
  ComplaintStatus,
  MapIssuePin,
  NotificationItem,
  PhotoItem,
  StatusHistoryEntry,
} from "@/types/domain";

interface SpecimenRow {
  id: string;
  code: string;
  title: string;
  area: string;
  category: AssetCategory;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  dueAt: string;
}

const SPECIMEN_ROWS: SpecimenRow[] = [
  {
    id: "1",
    code: "INF-2026-0142",
    title: "Deep pothole near 100ft Road signal",
    area: "Indiranagar",
    category: "road",
    status: "in_progress",
    priority: "critical",
    dueAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
  },
  {
    id: "2",
    code: "INF-2026-0141",
    title: "LED streetlight flickering on 8th Cross",
    area: "Malleshwaram",
    category: "streetlight",
    status: "assigned",
    priority: "medium",
    dueAt: new Date(Date.now() + 36 * 3600 * 1000).toISOString(),
  },
  {
    id: "3",
    code: "INF-2026-0140",
    title: "Water main joint seepage",
    area: "Jayanagar 4th Block",
    category: "pipeline",
    status: "verified",
    priority: "high",
    dueAt: new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
  },
];

const SPECIMEN_PINS: MapIssuePin[] = [
  {
    id: "1",
    code: "INF-2026-0142",
    title: "Deep pothole near 100ft Road signal",
    category: "road",
    status: "in_progress",
    priority: "critical",
    area: "Indiranagar",
    lat: 12.9784,
    lng: 77.6408,
  },
  {
    id: "2",
    code: "INF-2026-0141",
    title: "LED streetlight flickering on 8th Cross",
    category: "streetlight",
    status: "assigned",
    priority: "medium",
    area: "Malleshwaram",
    lat: 13.0035,
    lng: 77.5701,
  },
];

const SPECIMEN_TIMELINE: StatusHistoryEntry[] = [
  {
    id: "h1",
    fromStatus: null,
    toStatus: "pending",
    changedByName: "Ananya Rao",
    changedByRole: "citizen",
    note: "Reported pothole blocking left turn lane.",
    createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
  },
  {
    id: "h2",
    fromStatus: "pending",
    toStatus: "verified",
    changedByName: "Kiran Shetty",
    changedByRole: "admin",
    note: "Confirmed on ward inspection feed; marked critical.",
    createdAt: new Date(Date.now() - 36 * 3600 * 1000).toISOString(),
  },
];

const SPECIMEN_PHOTOS: PhotoItem[] = [
  {
    id: "p1",
    kind: "report",
    alt: "Road surface damage specimen",
    url: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='640' height='480'><rect width='100%' height='100%' fill='%23EFECE4'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='%235B6470' font-family='sans-serif' font-size='18'>Report Photo Specimen</text></svg>",
  },
];

export default function ComponentsPreviewPage() {
  const [files, setFiles] = React.useState<File[]>([]);
  const [coords, setCoords] = React.useState<{
    lat: number | null;
    lng: number | null;
  }>({
    lat: 12.9716,
    lng: 77.5946,
  });
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([
    {
      id: "n1",
      title: "INF-2026-0142 marked In Progress",
      body: "Worker Manjunath K started repair work in Indiranagar.",
      isRead: false,
      createdAt: new Date().toISOString(),
    },
  ]);

  const columns: DataTableColumn<SpecimenRow>[] = [
    {
      key: "code",
      header: "ID",
      sortValue: (r) => r.code,
      render: (r) => <span className="font-mono text-xs">{r.code}</span>,
    },
    {
      key: "title",
      header: "Issue",
      sortValue: (r) => r.title,
      render: (r) => (
        <div>
          <p className="font-medium text-foreground">{r.title}</p>
          <p className="text-xs text-muted-foreground">
            {CATEGORY_LABELS[r.category]}: {r.area}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "priority",
      header: "Priority",
      sortValue: (r) => r.priority,
      render: (r) => <PriorityBadge priority={r.priority} />,
    },
    {
      key: "sla",
      header: "SLA",
      render: (r) => <SlaIndicator dueAt={r.dueAt} status={r.status} />,
    },
  ];

  return (
    <AppShell
      roleLabel="Design Spec"
      userName="Kiran Shetty"
      navItems={[
        { label: "Components", href: "/dev/components", icon: LayoutDashboard },
        { label: "Table specimen", href: "#table", icon: ClipboardList, badge: 3 },
        { label: "Map specimen", href: "#maps", icon: MapPin },
        { label: "Media specimen", href: "#media", icon: Wrench },
      ]}
      notifications={notifications}
      onMarkNotificationRead={(id) =>
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
        )
      }
      onMarkAllNotificationsRead={() =>
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
      }
    >
      <div className="mx-auto max-w-6xl space-y-8">
        <PageHeader
          breadcrumbs={[
            { label: "InfraTrack", href: "/" },
            { label: "Dev" },
            { label: "Components" },
          ]}
          title="Civic utility component specification"
          count={16}
          description="Shared primitives, status indicators, tables, tabs, dialogs, and map controls. Radius max 4px."
          action={
            <Button
              size="sm"
              onClick={() => toast.success("Toast notification verified.")}
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Trigger toast
            </Button>
          }
        />

        {/* Buttons, Inputs, Badges, Avatars */}
        <section className="space-y-4 rounded-[4px] border border-border bg-card p-5">
          <h2 className="text-base font-semibold">
            Buttons, inputs, badges, and avatars
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="default">Report an issue</Button>
            <Button variant="outline">Track a complaint</Button>
            <Button variant="secondary">Save draft</Button>
            <Button variant="destructive">Reject issue</Button>
            <Button variant="ghost">Cancel</Button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="spec-input">Locality input (36px height, 4px radius)</Label>
              <Input id="spec-input" placeholder="Indiranagar, Ward 80" />
            </div>
            <div className="flex items-end gap-3">
              <Avatar name="Kiran Shetty" />
              <Avatar name="Ananya Rao" />
              <Badge>Default badge</Badge>
              <Badge variant="primary">Verified</Badge>
              <Badge variant="alert">Alert</Badge>
            </div>
          </div>
        </section>

        {/* Status, Priority, SLA, StatCard */}
        <section className="space-y-4 rounded-[4px] border border-border bg-card p-5">
          <h2 className="text-base font-semibold">
            Status badges, priority badges, and stat cards
          </h2>
          <div className="flex flex-wrap gap-2">
            {(
              [
                "pending",
                "verified",
                "assigned",
                "in_progress",
                "completed",
                "closed",
                "rejected",
              ] as ComplaintStatus[]
            ).map((status) => (
              <StatusBadge key={status} status={status} />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["low", "medium", "high", "critical"] as ComplaintPriority[]).map(
              (priority) => (
                <PriorityBadge key={priority} priority={priority} />
              )
            )}
            <SlaIndicator
              dueAt={new Date(Date.now() + 30 * 3600 * 1000).toISOString()}
              status="assigned"
            />
            <SlaIndicator
              dueAt={new Date(Date.now() - 4 * 3600 * 1000).toISOString()}
              status="in_progress"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Specimen counter A" value={0} trend="Live query target" />
            <StatCard label="Specimen counter B" value={12} trend="On schedule" trendTone="positive" />
            <StatCard label="Specimen counter C" value={3} trend="Past SLA" trendTone="alert" />
          </div>
        </section>

        {/* Tabs & DataTable */}
        <section id="table" className="space-y-3">
          <h2 className="text-base font-semibold">Tabs and data table</h2>
          <Tabs defaultValue="table">
            <TabsList>
              <TabsTrigger value="table">Table view</TabsTrigger>
              <TabsTrigger value="timeline">Timeline view</TabsTrigger>
            </TabsList>
            <TabsContent value="table">
              <DataTable
                data={SPECIMEN_ROWS}
                columns={columns}
                getRowId={(r) => r.id}
                searchPlaceholder="Filter by ID, title, or area..."
                filterFn={(r, q) =>
                  r.code.toLowerCase().includes(q) ||
                  r.title.toLowerCase().includes(q) ||
                  r.area.toLowerCase().includes(q)
                }
                rowActions={(r) => (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toast.info(`Selected ${r.code}`)}
                  >
                    Inspect
                  </Button>
                )}
              />
            </TabsContent>
            <TabsContent value="timeline">
              <div className="rounded-[4px] border border-border bg-card p-4">
                <StatusTimeline entries={SPECIMEN_TIMELINE} />
              </div>
            </TabsContent>
          </Tabs>
        </section>

        {/* EmptyState & Dialog */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <EmptyState
            icon={Inbox}
            title="No archived complaints"
            description="Closed complaints older than 90 days appear here for municipal audit."
            actionLabel="Open confirm dialog"
            onAction={() => setConfirmOpen(true)}
          />
          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title="Reject complaint INF-2026-0139?"
            description="This notifies the citizen and records the rejection reason in the status timeline."
            confirmLabel="Reject issue"
            destructive
            onConfirm={() => {
              setConfirmOpen(false);
              toast.success("Confirmation callback executed.");
            }}
          />
        </section>

        {/* Media & Maps */}
        <section id="media" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-[4px] border border-border bg-card p-4">
            <h2 className="text-base font-semibold">Photo gallery</h2>
            <PhotoGallery photos={SPECIMEN_PHOTOS} />
          </div>
          <div className="space-y-3 rounded-[4px] border border-border bg-card p-4">
            <h2 className="text-base font-semibold">Image uploader</h2>
            <ImageUploader files={files} onChange={setFiles} />
          </div>
        </section>

        <section id="maps" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-[4px] border border-border bg-card p-4">
            <h2 className="text-base font-semibold">Map picker</h2>
            <MapPicker
              lat={coords.lat}
              lng={coords.lng}
              onChange={(next) => setCoords(next)}
            />
          </div>
          <div className="space-y-3 rounded-[4px] border border-border bg-card p-4">
            <h2 className="text-base font-semibold">Issue map</h2>
            <IssueMap
              pins={SPECIMEN_PINS}
              heightClass="h-72"
              onSelectPin={(pin) => toast.info(`${pin.code}: ${pin.area}`)}
            />
          </div>
        </section>
      </div>
    </AppShell>
  );
}
