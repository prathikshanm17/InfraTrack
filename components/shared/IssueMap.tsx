"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import type { MapIssuePin } from "@/types/domain";

const IssueMapInner = dynamic(
  () => import("./IssueMapInner").then((mod) => mod.IssueMapInner),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[420px] w-full rounded-md" />,
  }
);

export function IssueMap(props: {
  pins: MapIssuePin[];
  heightClass?: string;
  zoom?: number;
  onSelectPin?: (pin: MapIssuePin) => void;
}) {
  return <IssueMapInner {...props} />;
}
