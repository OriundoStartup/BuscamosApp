// Tipos TypeScript para el esquema de la base de datos de Red de Búsqueda Ciudadana

export type AlertStatus = 'active' | 'found' | 'closed';
export type FoundReportStatus = 'pending' | 'matched' | 'resolved';
export type UserRole = 'caregiver' | 'moderator';
export type ContentReportStatus = 'pending' | 'reviewed' | 'dismissed';

export type ReportTargetType = 'missing_alert' | 'found_report';

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  created_at: string;
}

/** Columnas de la vista `missing_alerts_public` */
export interface MissingAlertPublic {
  id: string;
  full_name: string;
  nickname?: string | null;
  age: number;
  gender?: string | null;
  physical_description: string;
  last_seen_location: string;
  comuna: string;
  region: string;
  last_seen_date: string;
  photo_url: string;
  status: AlertStatus;
  is_hidden: boolean;
  expires_at: string;
  created_at: string;
  updated_at: string;
  has_medical_notes: boolean;
}

/** Tabla `missing_alerts`: lo público más las columnas privadas */
export interface MissingAlert extends Omit<MissingAlertPublic, 'has_medical_notes'> {
  user_id?: string | null;
  medical_notes?: string | null;
  lat?: number | null;
  lng?: number | null;
  contact_phone: string;
  manage_token_hash: string;
  consent_at: string;
  anonymized_at?: string | null;
}

/** Columnas de la vista `found_reports_public` */
export interface FoundReportPublic {
  id: string;
  estimated_age?: number | null;
  found_location: string;
  comuna: string;
  description: string;
  photo_url?: string | null;
  status: FoundReportStatus;
  matched_alert_id?: string | null;
  is_hidden: boolean;
  expires_at: string;
  created_at: string;
}

/** Tabla `found_reports`: lo público más las columnas privadas */
export interface FoundReport extends FoundReportPublic {
  reporter_phone: string;
  lat?: number | null;
  lng?: number | null;
  anonymized_at?: string | null;
}

/** Cruce sugerido entre una alerta y un hallazgo */
export interface MatchPair {
  alert: MissingAlertPublic;
  report: FoundReportPublic;
  score: number;
  reason: string;
}

/** Datos de una alerta que se muestran al sugerir coincidencias */
export type SuggestedAlert = Pick<
  MissingAlertPublic,
  'id' | 'full_name' | 'nickname' | 'age' | 'comuna' | 'photo_url' | 'last_seen_date' | 'physical_description'
>;

export interface ContentReport {
  id: string;
  target_type: ReportTargetType;
  target_id: string;
  reason: string;
  details?: string | null;
  status: ContentReportStatus;
  created_at: string;
}

