// Tipos TypeScript para el esquema de la base de datos de Red de Búsqueda Ciudadana

export type AlertStatus = 'active' | 'found' | 'closed';
export type FoundReportStatus = 'pending' | 'matched' | 'resolved';
export type UserRole = 'caregiver' | 'moderator';
export type ContentReportStatus = 'pending' | 'reviewed' | 'dismissed';

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  created_at: string;
}

export interface MissingAlert {
  id: string;
  user_id?: string | null;
  full_name: string;
  nickname?: string | null;
  age: number;
  gender?: string | null;
  physical_description: string;
  medical_notes?: string | null; // Privado
  last_seen_location: string;
  comuna: string;
  region: string;
  lat?: number | null;
  lng?: number | null;
  last_seen_date: string;
  photo_url: string;
  contact_phone?: string; // Privado, nunca en vistas públicas
  manage_token_hash?: string; // Privado
  consent_at: string;
  status: AlertStatus;
  is_hidden: boolean;
  expires_at: string;
  created_at: string;
  updated_at: string;
  has_medical_notes?: boolean; // Derivado para la vista pública
}

export interface MissingAlertPublic {
  id: string;
  user_id?: string | null;
  full_name: string;
  nickname?: string | null;
  age: number;
  gender?: string | null;
  physical_description: string;
  last_seen_location: string;
  comuna: string;
  region: string;
  lat?: number | null;
  lng?: number | null;
  last_seen_date: string;
  photo_url: string;
  status: AlertStatus;
  is_hidden: boolean;
  expires_at: string;
  created_at: string;
  updated_at: string;
  has_medical_notes: boolean;
}

export interface FoundReport {
  id: string;
  reporter_phone?: string; // Privado
  estimated_age?: number | null;
  found_location: string;
  comuna: string;
  lat?: number | null;
  lng?: number | null;
  description: string;
  photo_url?: string | null;
  status: FoundReportStatus;
  matched_alert_id?: string | null;
  is_hidden: boolean;
  created_at: string;
}

export interface ContentReport {
  id: string;
  target_type: 'missing_alert' | 'found_report';
  target_id: string;
  reason: string;
  details?: string | null;
  status: ContentReportStatus;
  created_at: string;
}

