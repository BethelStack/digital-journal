import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import {
  createSharedPage,
  joinSharedPage,
  leaveSharedPage,
  updateProfile,
} from '../lib/api';
import { sanitizeHandle } from '../lib/format';
import { Colors, Fonts, Radius, Spacing } from '../theme/colors';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import type { SharedPage } from '../types/models';
import { APP_CONFIG } from '../config/app';

export function SpacesScreen() {
  const {
    user,
    profile,
    sharedPages,
    activeSpace,
    setActiveSpace,
    refreshProfile,
    refreshSharedPages,
    signOut,
  } = useAuth();

  const [displayNameDraft, setDisplayNameDraft] = useState(profile?.display_name ?? '');
  const [editingName, setEditingName] = useState(false);
  const [savingName, setSavingName] = useState(false);

  const [modalMode, setModalMode] = useState<'create' | 'join' | null>(null);
  const [pageName, setPageName] = useState('');
  const [pageHandle, setPageHandle] = useState('');
  const [pageDescription, setPageDescription] = useState('');
  const [passcode, setPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function closeModal() {
    setModalMode(null);
    setPageName('');
    setPageHandle('');
    setPageDescription('');
    setPasscode('');
    setFormError(null);
  }

  async function handleSaveName() {
    if (!user || !displayNameDraft.trim()) return;
    setSavingName(true);
    try {
      await updateProfile(user.id, { display_name: displayNameDraft.trim() });
      await refreshProfile();
      setEditingName(false);
    } catch (err) {
      Alert.alert(
        'Could not update name',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setSavingName(false);
    }
  }

  async function handleSubmitSharedPage() {
    setFormError(null);
    const cleanHandle = sanitizeHandle(pageHandle);
    if (cleanHandle.length < 3) {
      setFormError('Handle must be at least 3 letters or numbers.');
      return;
    }
    if (modalMode === 'create' && !pageName.trim()) {
      setFormError('Please enter a name for the shared page.');
      return;
    }
    if (passcode.length < 4) {
      setFormError('Passcode must be at least 4 characters.');
      return;
    }

    setSubmitting(true);
    try {
      let page: SharedPage;
      if (modalMode === 'create') {
        page = await createSharedPage({
          handle: cleanHandle,
          name: pageName.trim(),
          description: pageDescription.trim(),
          passcode,
        });
      } else {
        page = await joinSharedPage({ handle: cleanHandle, passcode });
      }
      await refreshSharedPages();
      setActiveSpace({ type: 'shared', sharedPage: page });
      closeModal();
      Alert.alert(
        modalMode === 'create' ? 'Shared page ready' : 'Joined shared page',
        modalMode === 'create'
          ? `Share handle "${page.handle}" and the passcode with your friends so they can log into this page.`
          : `Switched to "${page.name}".`,
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not open shared page.');
    } finally {
      setSubmitting(false);
    }
  }

  function confirmLeave(page: SharedPage) {
    if (!user) return;
    Alert.alert(
      `Leave "${page.name}"?`,
      'You can always reopen it later with the page handle and passcode.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveSharedPage(page.id, user.id);
              await refreshSharedPages();
              if (activeSpace.sharedPage?.id === page.id) {
                setActiveSpace({ type: 'private', sharedPage: null });
              }
            } catch (err) {
              Alert.alert(
                'Could not leave page',
                err instanceof Error ? err.message : 'Please try again.',
              );
            }
          },
        },
      ],
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>Spaces & Account</Text>
          <Text style={styles.subtitle}>
            Keep your private journal separate from any shared friends pages.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(profile?.display_name || user?.email || 'D').slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>
                {profile?.display_name || 'Your Journal'}
              </Text>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {user?.email}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setDisplayNameDraft(profile?.display_name ?? '');
                setEditingName((prev) => !prev);
              }}
              style={styles.editPill}
            >
              <Text style={styles.editPillText}>{editingName ? 'Close' : 'Edit'}</Text>
            </Pressable>
          </View>

          {editingName ? (
            <View style={styles.nameEditor}>
              <Input
                label="Display name"
                value={displayNameDraft}
                onChangeText={setDisplayNameDraft}
                placeholder="Your name"
              />
              <Button title="Save name" onPress={handleSaveName} loading={savingName} />
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your spaces</Text>

          <Pressable
            onPress={() => setActiveSpace({ type: 'private', sharedPage: null })}
            style={[
              styles.spaceCard,
              activeSpace.type === 'private' && styles.spaceCardActive,
            ]}
          >
            <View style={[styles.spaceIcon, styles.iconPrivate]}>
              <Text>🔒</Text>
            </View>
            <View style={styles.spaceCopy}>
              <Text style={styles.spaceName}>Private journal</Text>
              <Text style={styles.spaceMeta}>Strictly visible only to you</Text>
            </View>
            {activeSpace.type === 'private' ? (
              <Text style={styles.activeBadge}>Active</Text>
            ) : null}
          </Pressable>

          {sharedPages.map((page) => {
            const isActive =
              activeSpace.type === 'shared' && activeSpace.sharedPage?.id === page.id;
            return (
              <Pressable
                key={page.id}
                onPress={() => setActiveSpace({ type: 'shared', sharedPage: page })}
                onLongPress={() => confirmLeave(page)}
                style={[styles.spaceCard, isActive && styles.spaceCardActive]}
              >
                <View style={[styles.spaceIcon, styles.iconShared]}>
                  <Text>✦</Text>
                </View>
                <View style={styles.spaceCopy}>
                  <Text style={styles.spaceName}>{page.name}</Text>
                  <Text style={styles.spaceMeta}>
                    @{page.handle}
                    {page.description ? ` · ${page.description}` : ''}
                  </Text>
                </View>
                {isActive ? (
                  <Text style={styles.activeBadge}>Active</Text>
                ) : (
                  <Text style={styles.openText}>Open</Text>
                )}
              </Pressable>
            );
          })}

          <View style={styles.actionRow}>
            <Button
              title="Create shared page"
              onPress={() => setModalMode('create')}
              style={styles.flex}
            />
            <Button
              title="Open with login"
              variant="secondary"
              onPress={() => setModalMode('join')}
              style={styles.flex}
            />
          </View>
          <Text style={styles.tip}>
            No invite links needed — share the page handle and passcode directly with friends,
            or stay purely in Private. Long-press a shared page to leave it.
          </Text>
        </View>

        <View style={styles.footer}>
          <Button
            title="Sign out"
            variant="danger"
            onPress={() =>
              Alert.alert('Sign out?', 'You can sign back in anytime.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
              ])
            }
          />
          <Text style={styles.version}>
            {APP_CONFIG.name} · Working name (rename in src/config/app.ts)
          </Text>
        </View>
      </ScrollView>

      <Modal
        visible={modalMode !== null}
        transparent
        animationType="slide"
        onRequestClose={closeModal}
      >
        <Pressable style={styles.backdrop} onPress={closeModal}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>
              {modalMode === 'create' ? 'Create shared page' : 'Open a shared page'}
            </Text>
            <Text style={styles.sheetSubtitle}>
              {modalMode === 'create'
                ? 'Choose a handle and passcode your friends will use to log into this shared space.'
                : 'Enter the shared page handle and passcode.'}
            </Text>

            {modalMode === 'create' ? (
              <Input
                label="Page name"
                placeholder="e.g. Weekend Crew, Our Journal"
                value={pageName}
                onChangeText={(text) => {
                  setPageName(text);
                  if (!pageHandle) setPageHandle(sanitizeHandle(text));
                }}
              />
            ) : null}

            <Input
              label="Page handle"
              placeholder="e.g. our-circle"
              value={pageHandle}
              onChangeText={(text) => setPageHandle(sanitizeHandle(text))}
              autoCapitalize="none"
              autoCorrect={false}
              helper="Lowercase letters, numbers, dashes or underscores (3–32 characters)."
            />

            {modalMode === 'create' ? (
              <Input
                label="Description (optional)"
                placeholder="A short note about this shared page"
                value={pageDescription}
                onChangeText={setPageDescription}
              />
            ) : null}

            <Input
              label="Passcode"
              placeholder="At least 4 characters"
              value={passcode}
              onChangeText={setPasscode}
              secureTextEntry
              autoCapitalize="none"
            />

            {formError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{formError}</Text>
              </View>
            ) : null}

            <View style={styles.actionRow}>
              <Button title="Cancel" variant="ghost" onPress={closeModal} style={styles.flex} />
              <Button
                title={modalMode === 'create' ? 'Create' : 'Open page'}
                onPress={handleSubmitSharedPage}
                loading={submitting}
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
  headerCopy: {
    gap: 4,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 26,
    color: Colors.ink,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.inkMuted,
  },
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.sageSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 19,
    fontWeight: '700',
    color: Colors.sageDark,
  },
  profileInfo: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ink,
  },
  profileEmail: {
    fontSize: 13,
    color: Colors.inkMuted,
  },
  editPill: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  editPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  nameEditor: {
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.md,
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.inkMuted,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  spaceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 14,
  },
  spaceCardActive: {
    borderColor: Colors.sage,
    backgroundColor: Colors.sageSoft,
  },
  spaceIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPrivate: {
    backgroundColor: Colors.surfaceMuted,
  },
  iconShared: {
    backgroundColor: Colors.terracottaSoft,
  },
  spaceCopy: {
    flex: 1,
    gap: 2,
  },
  spaceName: {
    fontSize: 15.5,
    fontWeight: '600',
    color: Colors.ink,
  },
  spaceMeta: {
    fontSize: 12.5,
    color: Colors.inkMuted,
  },
  activeBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.sageDark,
    backgroundColor: Colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  openText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.sageDark,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flex: {
    flex: 1,
  },
  tip: {
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.inkSubtle,
  },
  footer: {
    marginTop: Spacing.md,
    gap: 12,
  },
  version: {
    fontSize: 12,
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
  sheetSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.inkMuted,
    marginTop: -6,
  },
  errorBox: {
    backgroundColor: Colors.dangerSoft,
    borderRadius: Radius.sm,
    padding: 12,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 13.5,
  },
});
