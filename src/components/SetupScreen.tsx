import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { APP_CONFIG } from '../config/app';
import { Colors, Radius, Spacing } from '../theme/colors';

const STEPS = [
  {
    number: '1',
    title: 'Create a free Supabase project',
    detail: 'Go to supabase.com, click New Project, and choose a region close to you.',
  },
  {
    number: '2',
    title: 'Run the database schema',
    detail: 'Open SQL Editor in Supabase, paste the contents of supabase/schema.sql, and click Run.',
  },
  {
    number: '3',
    title: 'Add your keys to .env',
    detail:
      'Copy .env.example to .env, fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart Expo with npx expo start -c.',
  },
];

export function SetupScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>SETUP NEEDED</Text>
        </View>
        <Text style={styles.title}>{APP_CONFIG.name}</Text>
        <Text style={styles.subtitle}>
          Connect your free Supabase project once to unlock accounts, your private journal,
          media uploads, and shared pages.
        </Text>

        <View style={styles.card}>
          {STEPS.map((step, index) => (
            <View
              key={step.number}
              style={[styles.stepRow, index < STEPS.length - 1 && styles.stepDivider]}
            >
              <View style={styles.stepCircle}>
                <Text style={styles.stepNumber}>{step.number}</Text>
              </View>
              <View style={styles.stepCopy}>
                <Text style={styles.stepTitle}>{step.title}</Text>
                <Text style={styles.stepDetail}>{step.detail}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.codeBox}>
          <Text style={styles.codeLabel}>.env</Text>
          <Text style={styles.codeText}>
            EXPO_PUBLIC_SUPABASE_URL=https://YOUR_ID.supabase.co{'\n'}
            EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
          </Text>
        </View>

        <Text style={styles.footnote}>
          Tip: You can rename the app anytime in src/config/app.ts and app.json.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingTop: Spacing.xxl,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.sageSoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: Colors.sageDark,
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: Colors.inkMuted,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 14,
    paddingBottom: Spacing.md,
  },
  stepDivider: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.sage,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepNumber: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  stepCopy: {
    flex: 1,
    gap: 4,
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.ink,
  },
  stepDetail: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.inkMuted,
  },
  codeBox: {
    backgroundColor: '#2E312C',
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
  codeLabel: {
    color: Colors.sageMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  codeText: {
    color: '#F4F1EA',
    fontSize: 12.5,
    lineHeight: 19,
  },
  footnote: {
    fontSize: 13,
    color: Colors.inkSubtle,
    textAlign: 'center',
  },
});
