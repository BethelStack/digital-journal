import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { SetupScreen } from './src/components/SetupScreen';
import { SpaceSwitcher } from './src/components/SpaceSwitcher';
import { AuthScreen } from './src/screens/AuthScreen';
import { JournalScreen } from './src/screens/JournalScreen';
import { ComposerScreen } from './src/screens/ComposerScreen';
import { CollectionsScreen } from './src/screens/CollectionsScreen';
import { SpacesScreen } from './src/screens/SpacesScreen';
import { Colors, Fonts, Radius } from './src/theme/colors';
import type { Collection } from './src/types/models';

type TabKey = 'journal' | 'new' | 'collections' | 'spaces';

function MainApp() {
  const { configured, loading, session, profile, user, activeSpace } = useAuth();
  const [tab, setTab] = useState<TabKey>('journal');
  const [activeCollection, setActiveCollection] = useState<Collection | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const visibleCollection =
    activeCollection &&
    activeCollection.space_type === activeSpace.type &&
    (activeSpace.type === 'private'
      ? activeCollection.shared_page_id === null
      : activeCollection.shared_page_id === activeSpace.sharedPage?.id)
      ? activeCollection
      : null;

  if (!configured) {
    return <SetupScreen />;
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={Colors.sage} />
      </SafeAreaView>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  const headerTitle =
    tab === 'collections'
      ? 'my shelves'
      : tab === 'spaces'
        ? 'spaces & account'
        : visibleCollection
          ? visibleCollection.name.toLowerCase()
          : activeSpace.type === 'shared'
            ? (activeSpace.sharedPage?.name ?? 'shared page').toLowerCase()
            : 'my journal';

  const avatarLetter = (profile?.display_name || user?.email || 'D')
    .slice(0, 1)
    .toUpperCase();

  return (
    <SafeAreaView style={styles.outer} edges={['top', 'left', 'right']}>
      <View style={styles.shell}>
        {/* Minimal editorial top header */}
        {tab !== 'new' ? (
          <View style={styles.topBar}>
            <View style={styles.topLeft}>
              {tab === 'journal' && visibleCollection ? (
                <Pressable
                  onPress={() => setActiveCollection(null)}
                  hitSlop={10}
                  style={styles.backBtn}
                >
                  <Ionicons name="chevron-back" size={22} color={Colors.ink} />
                </Pressable>
              ) : null}
              {tab !== 'journal' ? (
                <Text style={styles.brandTitle} numberOfLines={1}>
                  {headerTitle}
                </Text>
              ) : null}
            </View>

            <View style={styles.topRight}>
              <SpaceSwitcher onManageSpaces={() => setTab('spaces')} />
              <Pressable
                onPress={() => setTab(tab === 'spaces' ? 'journal' : 'spaces')}
                hitSlop={10}
                style={styles.moreBtn}
              >
                <Ionicons name="ellipsis-horizontal" size={20} color={Colors.ink} />
              </Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.body}>
          {tab === 'journal' ? (
            <JournalScreen
              onNewMoment={() => setTab('new')}
              activeCollection={visibleCollection}
              refreshSignal={refreshSignal}
            />
          ) : null}

          {tab === 'new' ? (
            <ComposerScreen
              onSaved={() => {
                setRefreshSignal((n) => n + 1);
                setTab('journal');
              }}
              onCancel={() => setTab('journal')}
            />
          ) : null}

          {tab === 'collections' ? (
            <CollectionsScreen
              onSelectCollection={(col) => {
                setActiveCollection(col);
                setTab('journal');
              }}
              refreshSignal={refreshSignal}
            />
          ) : null}

          {tab === 'spaces' ? <SpacesScreen /> : null}
        </View>

        {/* Floating frosted bottom pill dock + separate circular + button */}
        {tab !== 'new' ? (
          <View pointerEvents="box-none" style={styles.dockAnchor}>
            <View style={styles.dockRow}>
              <BlurView
                intensity={Platform.OS === 'ios' ? 50 : 28}
                tint="light"
                style={styles.dockPill}
              >
                <DockIcon
                  name={tab === 'journal' ? 'grid' : 'grid-outline'}
                  active={tab === 'journal'}
                  onPress={() => setTab('journal')}
                />
                <DockIcon
                  name={tab === 'collections' ? 'albums' : 'albums-outline'}
                  active={tab === 'collections'}
                  onPress={() => setTab('collections')}
                />
                <DockIcon
                  name={tab === 'spaces' ? 'people' : 'people-outline'}
                  active={tab === 'spaces'}
                  onPress={() => setTab('spaces')}
                />
                <Pressable
                  onPress={() => setTab('spaces')}
                  style={[
                    styles.avatarDot,
                    tab === 'spaces' && styles.avatarDotActive,
                  ]}
                >
                  <Text style={styles.avatarDotText}>{avatarLetter}</Text>
                </Pressable>
              </BlurView>

              <Pressable
                onPress={() => setTab('new')}
                style={({ pressed }) => [styles.fabCircle, pressed && styles.fabPressed]}
              >
                <Ionicons name="add" size={26} color={Colors.ink} />
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

function DockIcon({
  name,
  active,
  onPress,
}: {
  name: React.ComponentProps<typeof Ionicons>['name'];
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.dockIconBtn, active && styles.dockIconBtnActive]}
    >
      <Ionicons
        name={name}
        size={21}
        color={active ? Colors.ink : Colors.inkMuted}
      />
    </Pressable>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <MainApp />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
  },
  shell: {
    flex: 1,
    width: '100%',
    maxWidth: 960,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 8,
    gap: 10,
    backgroundColor: Colors.background,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  backBtn: {
    marginLeft: -4,
    padding: 2,
  },
  brandTitle: {
    fontFamily: Fonts.serif,
    fontSize: 22,
    color: Colors.ink,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moreBtn: {
    padding: 4,
  },
  body: {
    flex: 1,
  },
  dockAnchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: Platform.OS === 'ios' ? 24 : 18,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  dockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 58,
    paddingHorizontal: 10,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    backgroundColor: Colors.dockGlass,
    borderWidth: 1,
    borderColor: Colors.dockBorder,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 8,
  },
  dockIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockIconBtnActive: {
    backgroundColor: 'rgba(28, 32, 36, 0.08)',
  },
  avatarDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.sageSoft,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
    marginRight: 4,
  },
  avatarDotActive: {
    borderColor: Colors.inkPill,
  },
  avatarDotText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.sageDark,
  },
  fabCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: Colors.dockGlass,
    borderWidth: 1,
    borderColor: Colors.dockBorder,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 8,
  },
  fabPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.95 }],
  },
});
