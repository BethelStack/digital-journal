import type { MoodKey } from '../theme/colors';

export type SpaceType = 'private' | 'shared';

export type MediaKind = 'image' | 'video' | 'audio';

export interface Profile {
  id: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface SharedPage {
  id: string;
  handle: string;
  name: string;
  description: string | null;
  created_by: string;
  created_at: string;
  member_count?: number;
}

export interface Collection {
  id: string;
  user_id: string;
  shared_page_id: string | null;
  space_type: SpaceType;
  name: string;
  description: string | null;
  accent_color: string | null;
  created_at: string;
}

export interface MomentMedia {
  id: string;
  moment_id: string;
  kind: MediaKind;
  storage_path: string;
  duration_ms: number | null;
  mime_type: string | null;
  sort_order: number;
  created_at: string;
  signed_url?: string;
}

export interface Moment {
  id: string;
  user_id: string;
  shared_page_id: string | null;
  space_type: SpaceType;
  collection_id: string | null;
  title: string | null;
  body: string | null;
  mood: MoodKey | null;
  /** Optional quote, Bible verse, or saved line (never required). */
  note_quote: string | null;
  note_quote_source: string | null;
  /** Optional saved link (e.g. TikTok, Maps, article, YouTube). */
  link_url: string | null;
  link_label: string | null;
  is_pinned?: boolean;
  tags: string[];
  recorded_at: string;
  created_at: string;
  updated_at: string;
  media?: MomentMedia[];
  author_name?: string;
  collection_name?: string | null;
}

export interface ActiveSpace {
  type: SpaceType;
  sharedPage: SharedPage | null;
}
