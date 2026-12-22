import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { deleteMoment, fetchMoments } from '../lib/api';
import { getGreeting } from '../lib/format';
import { Colors, Radius, Spacing } from '../theme/colors';
import type { Collection, Moment } from '../types/models';
import { MomentCard } from '../components/MomentCard';
import { Button } from '../components/Button';

type FilterKey = 'all' | 'photo' | 'video' | 'audio' | 'quote';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'photo', label: 'Photos' },
  { key: 'video', label: 'Videos' },
  { key: 'audio', label: 'Voice' },
  { key: 'quote', label: 'Notes & Quotes' },
];

interface JournalScreenProps {
  onNewMoment: () => void;
  activeCollection: Collection | null;
  onClearCollection: () => void;
  refreshSignal: number;
}

export function JournalScreen({
  onNewMoment,
  activeCollection,
  onClearCollection,
  refreshSignal,
}: JournalScreenProps) {
  const { user, profile, activeSpace } = useAuth();
  const [moments, setMoments] = useState<Moment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');

  const collectionId = activeCollection?.id ?? null;

  const load = useCallback(async () => {
    try {
      const data = await fetchMoments(activeSpace, {
        collectionId,
      });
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
    if (filter === 'all') return moments;
    if (filter === 'photo') {
      return moments.filter((m) => (m.media ?? []).some((x) => x.kind === 'image'));
    }
    if (filter === 'video') {
      return moments.filter((m) => (m.media ?? []).some((x) => x.kind === 'video'));
    }
    if (filter === 'audio') {
      return moments.filter((m) => (m.media ?? []).some((x) => x.kind === 'audio'));
    }
    return moments.filter((m) => Boolean(m.note_quote));
  }, [moments, filter]);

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

  const headerTitle = activeCollection
    ? activeCollection.name
    : activeSpace.type === 'shared'
      ? activeSpace.sharedPage?.name ?? 'Shared page'
      : `${getGreeting()}, ${profile?.display_name?.split(' ')[0] || 'friend'}`;

  const headerSubtitle = activeCollection
    ? 'Filtered collection · tap × to return to your full timeline'
    : activeSpace.type === 'shared'
      ? `Shared page · @${activeSpace.sharedPage?.handle ?? ''}`
      : 'Your private space to reflect and keep your days.';

  return (
    <View style={styles.container}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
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
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.titleRow}>
              <View style={styles.titleCopy}>
                <Text style={styles.title}>{headerTitle}</Text>
                <Text style={styles.subtitle}>{headerSubtitle}</Text>
              </View>
              {activeCollection ? (
                <Pressable onPress={onClearCollection} style={styles.clearBtn}>
                  <Text style={styles.clearBtnText}>×</Text>
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {FILTERS.map((f) => {
                const selected = filter === f.key;
                return (
                  <Pressable
                    key={f.key}
                    onPress={() => setFilter(f.key)}
                    style={[styles.filterPill, selected && styles.filterPillActive]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        selected && styles.filterTextActive,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => (
          <MomentCard
            moment={item}
            isOwn={item.user_id === user?.id}
            showAuthor={activeSpace.type === 'shared'}
            onDelete={handleDelete}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        ListEmptyComponent={
          loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={Colors.sage} />
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>🌿</Text>
              <Text style={styles.emptyTitle}>
                {filter === 'all' ? 'A quiet blank page' : 'Nothing here yet'}
              </Text>
              <Text style={styles.emptyText}>
                {filter === 'all'
                  ? 'Save a thought, photo, video, voice note, mood, or an optional quote whenever something feels worth keeping.'
                  : 'Try another filter or add a new moment.'}
              </Text>
              {filter === 'all' ? (
                <Button
                  title="Write your first moment"
                  onPress={onNewMoment}
                  style={styles.emptyBtn}
                />
              ) : null}
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  listContent: {
    padding: Spacing.lg,
    paddingBottom: 112,
  },
  headerBlock: {
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCopy: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 27,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.inkMuted,
    lineHeight: 20,
  },
  clearBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    fontSize: 20,
    lineHeight: 22,
    color: Colors.inkMuted,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  filterPillActive: {
    backgroundColor: Colors.sage,
    borderColor: Colors.sage,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  filterTextActive: {
    color: Colors.white,
  },
  sep: {
    height: 14,
  },
  center: {
    paddingVertical: 56,
    alignItems: 'center',
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 10,
  },
  emptyEmoji: {
    fontSize: 32,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: Colors.ink,
  },
  emptyText: {
    fontSize: 14.5,
    lineHeight: 22,
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  emptyBtn: {
    marginTop: 6,
  },
});
