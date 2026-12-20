export type UserRole = "citizen" | "admin" | "worker";

export type ComplaintStatus =
  | "pending"
  | "verified"
  | "assigned"
  | "in_progress"
  | "completed"
  | "closed"
  | "rejected";

export type ComplaintPriority = "low" | "medium" | "high" | "critical";

export type AssetCategory =
  | "road"
  | "bridge"
  | "streetlight"
  | "park"
  | "pipeline"
  | "public_building";

export type LocationSource = "gps" | "map_pin" | "manual";

export type LocationStatus =
  | "verified"
  | "pin_adjusted"
  | "low_accuracy"
  | "photo_mismatch"
  | "outside_area"
  | "taluk_mismatch"
  | "unverified";

export interface TalukRecord {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

export type ExifStatus = "matched" | "mismatch" | "no_exif";

export interface StatusHistoryEntry {
  id: string;
  fromStatus: ComplaintStatus | null;
  toStatus: ComplaintStatus;
  eventType?: "status" | "transferred";
  changedByName: string;
  changedByRole: UserRole;
  note?: string | null;
  createdAt: string;
}

export interface PhotoItem {
  id: string;
  url: string;
  alt: string;
  kind?: "report" | "before" | "after";
  uploadedAt?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  href?: string;
  isRead: boolean;
  createdAt: string;
}

export interface MapIssuePin {
  id: string;
  code: string;
  title: string;
  category: AssetCategory;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  area: string;
  lat: number;
  lng: number;
  talukId?: string | null;
  talukName?: string | null;
}

export interface AssetRecord {
  id: string;
  code: string;
  name: string;
  category: AssetCategory;
  ward: string;
  talukId?: string | null;
  talukName?: string | null;
  conditionScore: number;
  lat: number;
  lng: number;
  lastMaintainedAt: string | null;
}

export interface ComplaintRating {
  score: number;
  comment: string | null;
  createdAt: string;
  closureSeq?: number;
}

export interface ComplaintSummary {
  id: string;
  code: string;
  title: string;
  category: AssetCategory;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  area: string;
  talukId?: string | null;
  talukName?: string | null;
  transferredFromTalukId?: string | null;
  transferredFromTalukName?: string | null;
  transferCount?: number;
  lat: number;
  lng: number;
  slaDueAt: string | null;
  createdAt: string;
  updatedAt: string;
  assetName: string | null;
  hasRating?: boolean;
}

export interface ComplaintDetail extends ComplaintSummary {
  description: string;
  citizenId: string;
  citizenName: string;
  assignedWorkerId: string | null;
  assignedWorkerName: string | null;
  rejectionReason: string | null;
  internalNote: string | null;
  workNotes: string | null;
  materialsUsed?: string | null;
  timeSpentMinutes?: number | null;
  closedAt?: string | null;
  accuracyMeters: number | null;
  locationSource: LocationSource;
  capturedAt: string | null;
  locationStatus: LocationStatus;
  exifLat: number | null;
  exifLng: number | null;
  exifStatus?: ExifStatus;
  landmark?: string | null;
  gpsLatitude?: number | null;
  gpsLongitude?: number | null;
  pinDistanceMeters?: number | null;
  locationConfidenceReason: string | null;
  ipRegionFlag: string | null;
  photos: PhotoItem[];
  history: StatusHistoryEntry[];
  rating: ComplaintRating | null;
  ratingsHistory?: ComplaintRating[];
}

export interface WorkerOption {
  id: string;
  fullName: string;
  phone: string | null;
  activeTasks: number;
  talukId?: string | null;
  talukName?: string | null;
  assignedCategories?: AssetCategory[];
  assignedArea?: string | null;
  isActive?: boolean;
  mustChangePassword?: boolean;
}

export interface TalukAdminRecord {
  id: string;
  fullName: string;
  email?: string;
  phone: string | null;
  talukId: string | null;
  talukName: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
}

export interface AdminUserRecord {
  id: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  createdAt: string;
}

export interface MaintenanceRecord {
  id: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  complaintCode: string | null;
  workerName: string | null;
  summary: string;
  completedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string | null;
  createdAt: string;
}
