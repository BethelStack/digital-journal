import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
      : activeSpace.sharedPage?.name ?? 'Shared';

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.pill, pressed && styles.pillPressed]}
      >
        <Ionicons
          name={activeSpace.type === 'shared' ? 'people-outline' : 'lock-closed-outline'}
          size={13}
          color={activeSpace.type === 'shared' ? Colors.terracotta : Colors.inkMuted}
        />
        <Text style={styles.pillText} numberOfLines={1}>
          {label}
        </Text>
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
                  <Ionicons name="lock-closed-outline" size={18} color={Colors.sageDark} />
                </View>
                <View style={styles.optionCopy}>
                  <Text style={styles.optionTitle}>Private</Text>
                  <Text style={styles.optionMeta}>Only visible to you</Text>
                </View>
                {activeSpace.type === 'private' ? (
                  <Ionicons name="checkmark" size={18} color={Colors.sageDark} />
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
                      <Ionicons name="people-outline" size={18} color={Colors.terracotta} />
                    </View>
                    <View style={styles.optionCopy}>
                      <Text style={styles.optionTitle}>{page.name}</Text>
                      <Text style={styles.optionMeta}>@{page.handle}</Text>
                    </View>
                    {selected ? (
                      <Ionicons name="checkmark" size={18} color={Colors.sageDark} />
                    ) : null}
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
    gap: 5,
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    maxWidth: 160,
  },
  pillPressed: {
    opacity: 0.78,
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.ink,
    flexShrink: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 32, 36, 0.35)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xl,
    maxHeight: '75%',
    gap: Spacing.md,
  },
  handle: {
    alignSelf: 'center',
    width: 38,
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
