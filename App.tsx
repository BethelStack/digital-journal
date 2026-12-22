import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { SetupScreen } from './src/components/SetupScreen';
import { SpaceSwitcher } from './src/components/SpaceSwitcher';
import { AuthScreen } from './src/screens/AuthScreen';
import { JournalScreen } from './src/screens/JournalScreen';
import { ComposerScreen } from './src/screens/ComposerScreen';
import { CollectionsScreen } from './src/screens/CollectionsScreen';
import { SpacesScreen } from './src/screens/SpacesScreen';
import { APP_CONFIG } from './src/config/app';
import { Colors, Radius } from './src/theme/colors';
import type { Collection } from './src/types/models';

type TabKey = 'journal' | 'new' | 'collections' | 'spaces';

function MainApp() {
  const { configured, loading, session, activeSpace } = useAuth();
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

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {tab !== 'new' ? (
        <View style={styles.topBar}>
          <Text style={styles.brand}>{APP_CONFIG.name}</Text>
          <SpaceSwitcher onManageSpaces={() => setTab('spaces')} />
        </View>
      ) : null}

      <View style={styles.body}>
        {tab === 'journal' ? (
          <JournalScreen
            onNewMoment={() => setTab('new')}
            activeCollection={visibleCollection}
            onClearCollection={() => setActiveCollection(null)}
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

      {tab !== 'new' ? (
        <SafeAreaView edges={['bottom']} style={styles.tabSafe}>
          <View style={styles.tabBar}>
            <TabButton
              label="Journal"
              icon="◫"
              active={tab === 'journal'}
              onPress={() => setTab('journal')}
            />
            <Pressable
              onPress={() => setTab('new')}
              style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
            >
              <Text style={styles.fabText}>+</Text>
            </Pressable>
            <TabButton
              label="Shelves"
              icon="▦"
              active={tab === 'collections'}
              onPress={() => setTab('collections')}
            />
            <TabButton
              label="Spaces"
              icon="◎"
              active={tab === 'spaces'}
              onPress={() => setTab('spaces')}
            />
          </View>
        </SafeAreaView>
      ) : null}
    </SafeAreaView>
  );
}

function TabButton({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.tabBtn}>
      <Text style={[styles.tabIcon, active && styles.tabIconActive]}>{icon}</Text>
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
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
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.background,
  },
  brand: {
    fontSize: 19,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.3,
  },
  body: {
    flex: 1,
  },
  tabSafe: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  tabIcon: {
    fontSize: 18,
    color: Colors.inkSubtle,
  },
  tabIconActive: {
    color: Colors.sageDark,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.inkSubtle,
  },
  tabLabelActive: {
    color: Colors.sageDark,
  },
  fab: {
    width: 50,
    height: 50,
    borderRadius: Radius.pill,
    backgroundColor: Colors.sage,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 4,
  },
  fabPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }],
  },
  fabText: {
    color: Colors.white,
    fontSize: 28,
    fontWeight: '400',
    lineHeight: 30,
  },
});
