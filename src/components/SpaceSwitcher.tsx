import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { Colors, Radius, Spacing } from '../theme/colors';

interface SpaceSwitcherProps {
  onManageSpaces: () => void;
}

export function SpaceSwitcher({ onManageSpaces }: SpaceSwitcherProps) {
  const { activeSpace, setActiveSpace, sharedPages } = useAuth();
  const [open, setOpen] = useState(false);

  const label =
    activeSpace.type === 'private'
      ? 'Private'
      : activeSpace.sharedPage?.name ?? 'Shared page';

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.pill, pressed && styles.pillPressed]}
      >
        <View
          style={[
            styles.dot,
            activeSpace.type === 'shared' ? styles.dotShared : styles.dotPrivate,
          ]}
        />
        <Text style={styles.pillText} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>Choose space</Text>
            <Text style={styles.sheetSubtitle}>
              Your private journal and shared pages stay completely separate.
            </Text>

            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              <Pressable
                onPress={() => {
                  setActiveSpace({ type: 'private', sharedPage: null });
                  setOpen(false);
                }}
                style={[
                  styles.option,
                  activeSpace.type === 'private' && styles.optionActive,
                ]}
              >
                <View style={[styles.optionIcon, styles.iconPrivate]}>
                  <Text style={styles.optionIconText}>🔒</Text>
                </View>
                <View style={styles.optionCopy}>
                  <Text style={styles.optionTitle}>Private</Text>
                  <Text style={styles.optionMeta}>Only visible to you</Text>
                </View>
                {activeSpace.type === 'private' ? (
                  <Text style={styles.check}>✓</Text>
                ) : null}
              </Pressable>

              {sharedPages.length > 0 ? (
                <Text style={styles.sectionLabel}>SHARED PAGES</Text>
              ) : null}

              {sharedPages.map((page) => {
                const selected =
                  activeSpace.type === 'shared' &&
                  activeSpace.sharedPage?.id === page.id;
                return (
                  <Pressable
                    key={page.id}
                    onPress={() => {
                      setActiveSpace({ type: 'shared', sharedPage: page });
                      setOpen(false);
                    }}
                    style={[styles.option, selected && styles.optionActive]}
                  >
                    <View style={[styles.optionIcon, styles.iconShared]}>
                      <Text style={styles.optionIconText}>✦</Text>
                    </View>
                    <View style={styles.optionCopy}>
                      <Text style={styles.optionTitle}>{page.name}</Text>
                      <Text style={styles.optionMeta}>@{page.handle}</Text>
                    </View>
                    {selected ? <Text style={styles.check}>✓</Text> : null}
                  </Pressable>
                );
              })}
            </ScrollView>

            <Pressable
              onPress={() => {
                setOpen(false);
                onManageSpaces();
              }}
              style={({ pressed }) => [styles.manageBtn, pressed && styles.pillPressed]}
            >
              <Text style={styles.manageBtnText}>
                + Create or open a shared page
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    maxWidth: 210,
  },
  pillPressed: {
    opacity: 0.8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotPrivate: {
    backgroundColor: Colors.sage,
  },
  dotShared: {
    backgroundColor: Colors.terracotta,
  },
  pillText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: Colors.ink,
    flexShrink: 1,
  },
  chevron: {
    fontSize: 11,
    color: Colors.inkSubtle,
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
    maxHeight: '75%',
    gap: Spacing.md,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
    marginBottom: 4,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.ink,
  },
  sheetSubtitle: {
    fontSize: 14,
    color: Colors.inkMuted,
    marginTop: -8,
  },
  list: {
    maxHeight: 300,
  },
  listContent: {
    gap: 10,
    paddingVertical: 4,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: Colors.inkSubtle,
    marginTop: 8,
    marginLeft: 4,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 12,
  },
  optionActive: {
    borderColor: Colors.sage,
    backgroundColor: Colors.sageSoft,
  },
  optionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPrivate: {
    backgroundColor: Colors.sageSoft,
  },
  iconShared: {
    backgroundColor: Colors.terracottaSoft,
  },
  optionIconText: {
    fontSize: 16,
  },
  optionCopy: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.ink,
  },
  optionMeta: {
    fontSize: 12.5,
    color: Colors.inkMuted,
  },
  check: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.sageDark,
  },
  manageBtn: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderStyle: 'dashed',
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  manageBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.sageDark,
  },
});
