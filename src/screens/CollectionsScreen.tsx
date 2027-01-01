import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { createCollection, deleteCollection, fetchCollections } from '../lib/api';
import { Colors, Fonts, Radius, Spacing } from '../theme/colors';
import type { Collection } from '../types/models';
import { Button } from '../components/Button';
import { Input } from '../components/Input';

const ACCENT_SWATCHES = ['#6E856B', '#B9785C', '#9AA899', '#C9B393', '#7E8F98', '#8C7A6B'];

interface CollectionsScreenProps {
  onSelectCollection: (collection: Collection) => void;
  refreshSignal: number;
}

export function CollectionsScreen({
  onSelectCollection,
  refreshSignal,
}: CollectionsScreenProps) {
  const { user, activeSpace } = useAuth();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accent, setAccent] = useState(ACCENT_SWATCHES[0]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await fetchCollections(activeSpace);
      setCollections(data);
    } catch (err) {
      Alert.alert(
        'Could not load collections',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeSpace]);

  useEffect(() => {
    let active = true;
    fetchCollections(activeSpace)
      .then((data) => {
        if (active) setCollections(data);
      })
      .catch((err) => {
        if (active) {
          Alert.alert(
            'Could not load collections',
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
  }, [activeSpace, refreshSignal]);

  async function handleCreate() {
    if (!user || !name.trim()) return;
    setSaving(true);
    try {
      await createCollection({
        userId: user.id,
        space: activeSpace,
        name,
        description,
        accentColor: accent,
      });
      setName('');
      setDescription('');
      setAccent(ACCENT_SWATCHES[0]);
      setModalOpen(false);
      await load();
    } catch (err) {
      Alert.alert(
        'Could not create collection',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(item: Collection) {
    Alert.alert(
      `Remove "${item.name}"?`,
      'Your moments will stay safe in your timeline — only the shelf is removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCollection(item.id);
              await load();
            } catch (err) {
              Alert.alert(
                'Could not remove collection',
                err instanceof Error ? err.message : 'Please try again.',
              );
            }
          },
        },
      ],
    );
  }

  const spaceLabel =
    activeSpace.type === 'private'
      ? 'Private shelves'
      : activeSpace.sharedPage?.name ?? 'Shared shelves';

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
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
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Collections</Text>
            <Text style={styles.subtitle}>
              {spaceLabel} · organize moments however you like
            </Text>
          </View>
          <Pressable
            onPress={() => setModalOpen(true)}
            style={({ pressed }) => [styles.addPill, pressed && styles.pressed]}
          >
            <Text style={styles.addPillText}>+ New</Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={Colors.sage} />
          </View>
        ) : collections.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🗂️</Text>
            <Text style={styles.emptyTitle}>No collections yet</Text>
            <Text style={styles.emptyText}>
              Create optional shelves like Reflections, Daily Walks, Voice Notes, Travel, or
              Saved Quotes — whatever fits your life.
            </Text>
            <Button
              title="Create first collection"
              onPress={() => setModalOpen(true)}
              style={styles.emptyBtn}
            />
          </View>
        ) : (
          <View style={styles.grid}>
            {collections.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => onSelectCollection(item)}
                onLongPress={() => confirmDelete(item)}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              >
                <View
                  style={[
                    styles.swatch,
                    { backgroundColor: item.accent_color || Colors.sage },
                  ]}
                />
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.name}
                </Text>
                {item.description ? (
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : (
                  <Text style={styles.cardHint}>Tap to view moments</Text>
                )}
              </Pressable>
            ))}
          </View>
        )}

        {collections.length > 0 ? (
          <Text style={styles.tip}>Long-press a collection if you want to remove it.</Text>
        ) : null}
      </ScrollView>

      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setModalOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>New collection</Text>
            <Input
              label="Name"
              placeholder="e.g. Evening Reflections, Trips, Quotes"
              value={name}
              onChangeText={setName}
            />
            <Input
              label="Short note (optional)"
              placeholder="What belongs here?"
              value={description}
              onChangeText={setDescription}
            />
            <View style={styles.swatchSection}>
              <Text style={styles.swatchLabel}>Color</Text>
              <View style={styles.swatchRow}>
                {ACCENT_SWATCHES.map((color) => (
                  <Pressable
                    key={color}
                    onPress={() => setAccent(color)}
                    style={[
                      styles.swatchPick,
                      { backgroundColor: color },
                      accent === color && styles.swatchSelected,
                    ]}
                  />
                ))}
              </View>
            </View>
            <View style={styles.sheetActions}>
              <Button
                title="Cancel"
                variant="ghost"
                onPress={() => setModalOpen(false)}
                style={styles.flex}
              />
              <Button
                title="Create"
                onPress={handleCreate}
                loading={saving}
                disabled={!name.trim()}
                style={styles.flex}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.lg,
    paddingBottom: 110,
    gap: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerCopy: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 26,
    color: Colors.ink,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13.5,
    color: Colors.inkMuted,
  },
  addPill: {
    backgroundColor: Colors.inkPill,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  addPillText: {
    color: Colors.white,
    fontSize: 13.5,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.85,
  },
  center: {
    paddingVertical: 48,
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
  emptyIcon: {
    fontSize: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '48%',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 8,
    minHeight: 126,
  },
  swatch: {
    width: 28,
    height: 8,
    borderRadius: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ink,
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 18,
    color: Colors.inkMuted,
  },
  cardHint: {
    fontSize: 12.5,
    color: Colors.inkSubtle,
  },
  tip: {
    fontSize: 12.5,
    color: Colors.inkSubtle,
    textAlign: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(46, 49, 44, 0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radius.lg + 4,
    borderTopRightRadius: Radius.lg + 4,
    padding: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.ink,
  },
  swatchSection: {
    gap: 8,
  },
  swatchLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 12,
  },
  swatchPick: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  swatchSelected: {
    borderWidth: 3,
    borderColor: Colors.ink,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  flex: {
    flex: 1,
  },
});
