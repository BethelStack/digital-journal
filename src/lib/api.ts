import { APP_CONFIG } from '../config/app';
import { requireSupabase } from './supabase';
import { inferExtension } from './format';
import type {
  ActiveSpace,
  Collection,
  MediaKind,
  Moment,
  MomentMedia,
  Profile,
  SharedPage,
} from '../types/models';
import type { MoodKey } from '../theme/colors';

export interface LocalMediaDraft {
  id: string;
  kind: MediaKind;
  uri: string;
  mimeType: string;
  durationMs?: number | null;
}

export interface CreateMomentInput {
  space: ActiveSpace;
  collectionId: string | null;
  title: string;
  body: string;
  mood: MoodKey | null;
  noteQuote: string;
  noteQuoteSource: string;
  linkUrl: string;
  linkLabel: string;
  isPinned?: boolean;
  tags: string[];
  media: LocalMediaDraft[];
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function updateProfile(
  userId: string,
  updates: { display_name?: string; bio?: string | null },
): Promise<Profile> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select('*')
    .single();
  if (error) throw error;
  return data as Profile;
}

export async function fetchMySharedPages(): Promise<SharedPage[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('shared_pages')
    .select('id, handle, name, description, created_by, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as SharedPage[];
}

export async function createSharedPage(params: {
  handle: string;
  name: string;
  description: string;
  passcode: string;
}): Promise<SharedPage> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('create_shared_page', {
    p_handle: params.handle,
    p_name: params.name,
    p_description: params.description,
    p_passcode: params.passcode,
  });
  if (error) throw error;
  return data as SharedPage;
}

export async function joinSharedPage(params: {
  handle: string;
  passcode: string;
}): Promise<SharedPage> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('join_shared_page', {
    p_handle: params.handle,
    p_passcode: params.passcode,
  });
  if (error) throw error;
  return data as SharedPage;
}

export async function leaveSharedPage(sharedPageId: string, userId: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from('shared_page_members')
    .delete()
    .eq('shared_page_id', sharedPageId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function fetchCollections(space: ActiveSpace): Promise<Collection[]> {
  const sb = requireSupabase();
  let query = sb
    .from('collections')
    .select('*')
    .eq('space_type', space.type)
    .order('created_at', { ascending: true });

  if (space.type === 'shared' && space.sharedPage) {
    query = query.eq('shared_page_id', space.sharedPage.id);
  } else {
    query = query.is('shared_page_id', null);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Collection[];
}

export async function createCollection(params: {
  userId: string;
  space: ActiveSpace;
  name: string;
  description?: string;
  accentColor?: string;
}): Promise<Collection> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('collections')
    .insert({
      user_id: params.userId,
      shared_page_id: params.space.type === 'shared' ? params.space.sharedPage?.id ?? null : null,
      space_type: params.space.type,
      name: params.name.trim(),
      description: params.description?.trim() || null,
      accent_color: params.accentColor || '#6E856B',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Collection;
}

export async function deleteCollection(collectionId: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('collections').delete().eq('id', collectionId);
  if (error) throw error;
}

async function signMediaUrls(mediaList: MomentMedia[]): Promise<MomentMedia[]> {
  if (mediaList.length === 0) return mediaList;
  const sb = requireSupabase();
  const paths = mediaList.map((m) => m.storage_path);
  const { data, error } = await sb.storage
    .from(APP_CONFIG.storageBucket)
    .createSignedUrls(paths, 60 * 60);
  if (error || !data) return mediaList;
  const map = new Map<string, string>();
  data.forEach((entry) => {
    if (entry.path && entry.signedUrl) map.set(entry.path, entry.signedUrl);
  });
  return mediaList.map((m) => ({ ...m, signed_url: map.get(m.storage_path) }));
}

export async function fetchMoments(
  space: ActiveSpace,
  options?: { collectionId?: string | null },
): Promise<Moment[]> {
  const sb = requireSupabase();
  let query = sb
    .from('moments')
    .select(
      '*, media:moment_media(*), collection:collections(name), author:profiles(display_name)',
    )
    .eq('space_type', space.type)
    .order('is_pinned', { ascending: false })
    .order('recorded_at', { ascending: false })
    .limit(100);

  if (space.type === 'shared' && space.sharedPage) {
    query = query.eq('shared_page_id', space.sharedPage.id);
  } else {
    query = query.is('shared_page_id', null);
  }

  if (options?.collectionId) {
    query = query.eq('collection_id', options.collectionId);
  }

  const { data, error } = await query;
  if (error) throw error;

  const rawRows = (data ?? []) as (Moment & {
    media?: MomentMedia[];
    collection?: { name: string } | null;
    author?: { display_name: string } | null;
  })[];

  const allMedia: MomentMedia[] = rawRows.flatMap((row) => row.media ?? []);
  const signedMedia = await signMediaUrls(allMedia);
  const signedById = new Map(signedMedia.map((m) => [m.id, m]));

  return rawRows.map((row) => ({
    ...row,
    collection_name: row.collection?.name ?? null,
    author_name: row.author?.display_name ?? undefined,
    media: (row.media ?? [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((m) => signedById.get(m.id) ?? m),
  }));
}

async function uploadMediaFile(
  userId: string,
  space: ActiveSpace,
  item: LocalMediaDraft,
): Promise<string> {
  const sb = requireSupabase();
  const ext = inferExtension(item.uri, item.mimeType);
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const path =
    space.type === 'shared' && space.sharedPage
      ? `shared/${space.sharedPage.id}/${userId}/${fileName}`
      : `private/${userId}/${fileName}`;

  const response = await fetch(item.uri);
  const arrayBuffer = await response.arrayBuffer();

  const { error } = await sb.storage
    .from(APP_CONFIG.storageBucket)
    .upload(path, arrayBuffer, {
      contentType: item.mimeType,
      upsert: false,
    });
  if (error) throw error;
  return path;
}

export async function createMoment(
  userId: string,
  input: CreateMomentInput,
): Promise<Moment> {
  const sb = requireSupabase();
  const { data: moment, error } = await sb
    .from('moments')
    .insert({
      user_id: userId,
      shared_page_id: input.space.type === 'shared' ? input.space.sharedPage?.id ?? null : null,
      space_type: input.space.type,
      collection_id: input.collectionId,
      title: input.title.trim() || null,
      body: input.body.trim() || null,
      mood: input.mood,
      note_quote: input.noteQuote.trim() || null,
      note_quote_source: input.noteQuoteSource.trim() || null,
      link_url: input.linkUrl.trim() || null,
      link_label: input.linkLabel.trim() || null,
      is_pinned: Boolean(input.isPinned),
      tags: input.tags,
      recorded_at: new Date().toISOString(),
    })
    .select('*')
    .single();
  if (error) throw error;

  if (input.media.length > 0) {
    const uploadedRows: {
      moment_id: string;
      kind: MediaKind;
      storage_path: string;
      duration_ms: number | null;
      mime_type: string;
      sort_order: number;
    }[] = [];

    for (let i = 0; i < input.media.length; i += 1) {
      const item = input.media[i];
      const storagePath = await uploadMediaFile(userId, input.space, item);
      uploadedRows.push({
        moment_id: moment.id,
        kind: item.kind,
        storage_path: storagePath,
        duration_ms: item.durationMs ?? null,
        mime_type: item.mimeType,
        sort_order: i,
      });
    }

    const { error: mediaError } = await sb.from('moment_media').insert(uploadedRows);
    if (mediaError) throw mediaError;
  }

  return moment as Moment;
}

export async function updateMomentBody(momentId: string, body: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from('moments')
    .update({ body })
    .eq('id', momentId);
  if (error) throw error;
}

export async function toggleMomentPin(momentId: string, isPinned: boolean): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from('moments')
    .update({ is_pinned: isPinned })
    .eq('id', momentId);
  if (error) throw error;
}

export async function deleteMoment(moment: Moment): Promise<void> {
  const sb = requireSupabase();
  const paths = (moment.media ?? []).map((m) => m.storage_path);
  if (paths.length > 0) {
    await sb.storage.from(APP_CONFIG.storageBucket).remove(paths);
  }
  const { error } = await sb.from('moments').delete().eq('id', moment.id);
  if (error) throw error;
}
