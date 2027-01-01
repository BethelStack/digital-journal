import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { deleteMoment, fetchMoments, toggleMomentPin, updateMomentBody } from '../lib/api';
import { toggleCheckboxLine } from '../lib/richText';
import { Colors, Fonts, MOOD_OPTIONS, Radius, Spacing, type MoodKey } from '../theme/colors';
import type { Collection, Moment } from '../types/models';
import { MomentCard } from '../components/MomentCard';
import { MomentDetailModal } from '../components/MomentDetailModal';
import { Button } from '../components/Button';

type FilterKey = 'all' | 'photo' | 'video' | 'thought' | 'voice' | 'link' | 'quote';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'photo', label: 'Photos' },
  { key: 'video', label: 'Videos' },
  { key: 'thought', label: 'Thoughts' },
  { key: 'link', label: 'Links' },
  { key: 'voice', label: 'Voice' },
  { key: 'quote', label: 'Quotes' },
];

interface JournalScreenProps {
  onNewMoment: () => void;
  activeCollection: Collection | null;
  refreshSignal: number;
}

export function JournalScreen({
  onNewMoment,
  activeCollection,
  refreshSignal,
}: JournalScreenProps) {
  const { user, profile, activeSpace } = useAuth();
  const { width } = useWindowDimensions();
  const columnCount = width >= 720 ? 3 : 2;

  const [moments, setMoments] = useState<Moment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [selectedMood, setSelectedMood] = useState<MoodKey | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [moodOpen, setMoodOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMoment, setSelectedMoment] = useState<Moment | null>(null);

  const collectionId = activeCollection?.id ?? null;

  const load = useCallback(async () => {
    try {
      const data = await fetchMoments(activeSpace, { collectionId });
      setMoments(data);
    } catch (err) {
      Alert.alert(
        'Could not load journal',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeSpace, collectionId]);

  useEffect(() => {
    let active = true;
    fetchMoments(activeSpace, { collectionId })
      .then((data) => {
        if (active) setMoments(data);
      })
      .catch((err) => {
        if (active) {
          Alert.alert(
            'Could not load journal',
            err instanceof Error ? err.message : 'Please try again.',
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      active = false;
    };
  }, [activeSpace, collectionId, refreshSignal]);

  const filtered = useMemo(() => {
    let list = moments;

    if (filter === 'photo') {
      list = list.filter((m) => (m.media ?? []).some((x) => x.kind === 'image'));
    } else if (filter === 'video') {
      list = list.filter((m) => (m.media ?? []).some((x) => x.kind === 'video'));
    } else if (filter === 'voice') {
      list = list.filter((m) => (m.media ?? []).some((x) => x.kind === 'audio'));
    } else if (filter === 'link') {
      list = list.filter((m) => Boolean(m.link_url));
    } else if (filter === 'quote') {
      list = list.filter((m) => Boolean(m.note_quote));
    } else if (filter === 'thought') {
      list = list.filter(
        (m) => Boolean(m.body || m.title) && (m.media ?? []).length === 0 && !m.link_url,
      );
    }

    if (selectedMood) {
      list = list.filter((m) => m.mood === selectedMood);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((m) => {
        const hay = [
          m.title,
          m.body,
          m.note_quote,
          m.note_quote_source,
          m.link_label,
          m.link_url,
          m.collection_name,
          ...(m.tags ?? []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }

    return list;
  }, [moments, filter, selectedMood, searchQuery]);

  // Distribute items across columns for an organic staggered masonry layout
  const columns = useMemo(() => {
    const buckets: { moment: Moment; index: number }[][] = Array.from(
      { length: columnCount },
      () => [],
    );
    filtered.forEach((moment, index) => {
      buckets[index % columnCount].push({ moment, index });
    });
    return buckets;
  }, [filtered, columnCount]);

  async function handleTogglePin(moment: Moment) {
    const nextPinned = !moment.is_pinned;
    try {
      await toggleMomentPin(moment.id, nextPinned);
      setMoments((prev) =>
        prev
          .map((item) =>
            item.id === moment.id ? { ...item, is_pinned: nextPinned } : item,
          )
          .sort((a, b) => {
            if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) {
              return a.is_pinned ? -1 : 1;
            }
            return new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime();
          }),
      );
      setSelectedMoment((cur) =>
        cur && cur.id === moment.id ? { ...cur, is_pinned: nextPinned } : cur,
      );
    } catch (err) {
      Alert.alert(
        'Could not update pin',
        err instanceof Error ? err.message : 'Please try again.',
      );
    }
  }

  async function handleToggleCheckbox(moment: Moment, lineIndex: number) {
    if (!moment.body) return;
    const nextBody = toggleCheckboxLine(moment.body, lineIndex);
    setMoments((prev) =>
      prev.map((item) => (item.id === moment.id ? { ...item, body: nextBody } : item)),
    );
    setSelectedMoment((cur) =>
      cur && cur.id === moment.id ? { ...cur, body: nextBody } : cur,
    );
    try {
      await updateMomentBody(moment.id, nextBody);
    } catch (err) {
      Alert.alert(
        'Could not save checkbox',
        err instanceof Error ? err.message : 'Please try again.',
      );
    }
  }

  async function handleDelete(moment: Moment) {
    try {
      await deleteMoment(moment);
      setMoments((prev) => prev.filter((item) => item.id !== moment.id));
    } catch (err) {
      Alert.alert(
        'Could not delete moment',
        err instanceof Error ? err.message : 'Please try again.',
      );
    }
  }

  const coverImageUri = useMemo(() => {
    for (const m of moments) {
      const img = (m.media ?? []).find((x) => x.kind === 'image' && x.signed_url);
      if (img?.signed_url) return img.signed_url;
    }
    return null;
  }, [moments]);

  const heroTitle = activeCollection
    ? activeCollection.name
    : activeSpace.type === 'shared'
      ? activeSpace.sharedPage?.name ?? 'shared page'
      : 'my journal';

  const ownerName = profile?.display_name || user?.email?.split('@')[0] || 'me';
  const ownerInitial = ownerName.slice(0, 1).toUpperCase();
  const saveCountLabel = `${moments.length} ${moments.length === 1 ? 'save' : 'saves'}`;

  return (
    <View style={styles.container}>
      {/* Editorial Hero Header matching reference pattern */}
      <View style={styles.heroRow}>
        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle} numberOfLines={2}>
            {heroTitle}
          </Text>
          <Text style={styles.heroCount}>{saveCountLabel}</Text>
          <View style={styles.byRow}>
            <Text style={styles.byPrefix}>by</Text>
            <View style={styles.byAvatar}>
              <Text style={styles.byAvatarText}>{ownerInitial}</Text>
            </View>
            <Text style={styles.byName} numberOfLines={1}>
              {activeSpace.type === 'shared'
                ? `@${activeSpace.sharedPage?.handle ?? 'shared'}`
                : ownerName}
            </Text>
          </View>
        </View>

        {coverImageUri ? (
          <Image
            source={{ uri: coverImageUri }}
            style={styles.heroThumb}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.heroThumbPlaceholder}>
            <Ionicons name="sparkles-outline" size={26} color={Colors.sageDark} />
          </View>
        )}
      </View>

      {/* Horizontal Filter / Search / Pill Bar */}
      <View style={styles.filterBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterBar}
        >
          <Pressable
            onPress={() => setMoodOpen((prev) => !prev)}
            style={[
              styles.circleBtn,
              (moodOpen || selectedMood) && styles.circleBtnActive,
            ]}
          >
            <Ionicons
              name="options-outline"
              size={17}
              color={moodOpen || selectedMood ? Colors.white : Colors.ink}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              setSearchOpen((prev) => !prev);
              if (searchOpen) setSearchQuery('');
            }}
            style={[styles.circleBtn, searchOpen && styles.circleBtnActive]}
          >
            <Ionicons
              name="search-outline"
              size={17}
              color={searchOpen ? Colors.white : Colors.ink}
            />
          </Pressable>

          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text
                  style={[styles.filterText, active && styles.filterTextActive]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {searchOpen ? (
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={16} color={Colors.inkSubtle} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search thoughts, links, tags, quotes..."
              placeholderTextColor={Colors.inkSubtle}
              autoFocus
              style={styles.searchInput}
            />
            {searchQuery ? (
              <Pressable onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color={Colors.inkSubtle} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {moodOpen ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.moodRow}
          >
            {MOOD_OPTIONS.map((m) => {
              const active = selectedMood === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => setSelectedMood(active ? null : m.key)}
                  style={[styles.moodPill, active && styles.moodPillActive]}
                >
                  <Text style={styles.moodEmoji}>{m.emoji}</Text>
                  <Text style={[styles.moodLabel, active && styles.moodLabelActive]}>
                    {m.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {/* Masonry Content */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={Colors.sage}
          />
        }
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={Colors.sage} />
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🌿</Text>
            <Text style={styles.emptyTitle}>
              {moments.length === 0 ? 'your journal starts here' : 'nothing matches yet'}
            </Text>
            <Text style={styles.emptyText}>
              {moments.length === 0
                ? 'Tap + to add a photo, video, voice note, link, thought, or optional quote — everything appears as soft cards here.'
                : 'Try clearing your filter or search.'}
            </Text>
            {moments.length === 0 ? (
              <Button
                title="Add first moment"
                onPress={onNewMoment}
                style={styles.emptyBtn}
              />
            ) : null}
          </View>
        ) : (
          <View style={styles.masonryRow}>
            {columns.map((colItems, colIdx) => (
              <View key={`col-${colIdx}`} style={styles.masonryCol}>
                {colItems.map(({ moment, index }) => (
                  <MomentCard
                    key={moment.id}
                    moment={moment}
                    index={index}
                    showAuthor={activeSpace.type === 'shared'}
                    onPress={setSelectedMoment}
                  />
                ))}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <MomentDetailModal
        moment={selectedMoment}
        isOwn={selectedMoment?.user_id === user?.id}
        showAuthor={activeSpace.type === 'shared'}
        onClose={() => setSelectedMoment(null)}
        onTogglePin={handleTogglePin}
        onToggleCheckbox={handleToggleCheckbox}
        onDelete={handleDelete}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingHorizontal: Spacing.md + 2,
    paddingTop: 6,
    paddingBottom: 14,
  },
  heroCopy: {
    flex: 1,
    gap: 5,
  },
  heroTitle: {
    fontFamily: Fonts.serif,
    fontSize: 28,
    lineHeight: 33,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.5,
  },
  heroCount: {
    fontSize: 13.5,
    fontWeight: '500',
    color: Colors.inkSubtle,
  },
  byRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  byPrefix: {
    fontSize: 13,
    color: Colors.inkSubtle,
  },
  byAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.sageSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  byAvatarText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.sageDark,
  },
  byName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: Colors.ink,
    flexShrink: 1,
  },
  heroThumb: {
    width: 96,
    height: 96,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surfaceMuted,
  },
  heroThumbPlaceholder: {
    width: 96,
    height: 96,
    borderRadius: Radius.lg,
    backgroundColor: Colors.sageSoft,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBarWrap: {
    gap: 10,
    paddingTop: 2,
    paddingBottom: 12,
    backgroundColor: Colors.background,
  },
  filterBar: {
    paddingHorizontal: Spacing.md,
    gap: 8,
    alignItems: 'center',
  },
  circleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtnActive: {
    backgroundColor: Colors.inkPill,
  },
  filterPill: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: Colors.inkPill,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  filterTextActive: {
    color: Colors.white,
  },
  searchWrap: {
    marginHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.ink,
    paddingVertical: 0,
  },
  moodRow: {
    paddingHorizontal: Spacing.md,
    gap: 6,
  },
  moodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  moodPillActive: {
    backgroundColor: Colors.sageSoft,
    borderColor: Colors.sage,
  },
  moodEmoji: {
    fontSize: 12,
  },
  moodLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  moodLabelActive: {
    color: Colors.sageDark,
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: 4,
    paddingBottom: 116,
  },
  masonryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  masonryCol: {
    flex: 1,
    gap: 10,
  },
  center: {
    paddingVertical: 64,
    alignItems: 'center',
  },
  emptyCard: {
    marginTop: 28,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 10,
  },
  emptyEmoji: {
    fontSize: 32,
  },
  emptyTitle: {
    fontFamily: Fonts.serif,
    fontSize: 22,
    color: Colors.ink,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 21,
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  emptyBtn: {
    marginTop: 6,
  },
});
