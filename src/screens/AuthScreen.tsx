import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { APP_CONFIG } from '../config/app';
import { requireSupabase } from '../lib/supabase';
import { Colors, Radius, Spacing } from '../theme/colors';
import { Button } from '../components/Button';
import { Input } from '../components/Input';

export function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit() {
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Password should be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const sb = requireSupabase();
      if (mode === 'signin') {
        const { error: signInError } = await sb.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInError) throw signInError;
      } else {
        const { data, error: signUpError } = await sb.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              display_name: displayName.trim() || trimmedEmail.split('@')[0],
            },
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
            setError(
              'An account with this email already exists. Try signing in with your password, or tap "Forgot password?" below.',
            );
          } else {
            setNotice(
              'Account created! Check your email to confirm your address, then sign in here.',
            );
          }
          setMode('signin');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError(null);
    setNotice(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError('Enter your email above first, then tap "Forgot password?".');
      return;
    }
    setLoading(true);
    try {
      const sb = requireSupabase();
      const { error: resetError } = await sb.auth.resetPasswordForEmail(trimmedEmail);
      if (resetError) throw resetError;
      setNotice('Password reset link sent! Check your email inbox (and spam folder).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <View style={styles.mark}>
              <Text style={styles.markText}>✦</Text>
            </View>
            <Text style={styles.appName}>{APP_CONFIG.name}</Text>
            <Text style={styles.tagline}>{APP_CONFIG.tagline}</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.toggleRow}>
              <Pressable
                onPress={() => {
                  setMode('signin');
                  setError(null);
                }}
                style={[styles.toggleButton, mode === 'signin' && styles.toggleActive]}
              >
                <Text
                  style={[styles.toggleText, mode === 'signin' && styles.toggleTextActive]}
                >
                  Sign in
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMode('signup');
                  setError(null);
                }}
                style={[styles.toggleButton, mode === 'signup' && styles.toggleActive]}
              >
                <Text
                  style={[styles.toggleText, mode === 'signup' && styles.toggleTextActive]}
                >
                  Create account
                </Text>
              </Pressable>
            </View>

            <View style={styles.fields}>
              {mode === 'signup' ? (
                <Input
                  label="Your name"
                  placeholder="How should we greet you?"
                  value={displayName}
                  onChangeText={setDisplayName}
                  autoCapitalize="words"
                />
              ) : null}

              <Input
                label="Email"
                placeholder="you@example.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />

              <Input
                label="Password"
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
              />
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {notice ? (
              <View style={styles.noticeBox}>
                <Text style={styles.noticeText}>{notice}</Text>
              </View>
            ) : null}

            <Button
              title={mode === 'signin' ? 'Enter my space' : 'Start journaling'}
              onPress={handleSubmit}
              loading={loading}
            />

            {mode === 'signin' ? (
              <Pressable onPress={handleForgotPassword} style={styles.forgotBtn}>
                <Text style={styles.forgotText}>Forgot password?</Text>
              </Pressable>
            ) : null}
          </View>

          <Text style={styles.helper}>
            Start with your private journal. Whenever you want, create or join a shared page
            with friends — or keep everything strictly for yourself.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.xl,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  header: {
    alignItems: 'center',
    gap: 10,
  },
  mark: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: Colors.sageSoft,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: {
    fontSize: 24,
    color: Colors.sageDark,
  },
  appName: {
    fontSize: 32,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.6,
  },
  tagline: {
    fontSize: 15,
    color: Colors.inkMuted,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 280,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    padding: 4,
    gap: 4,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  toggleActive: {
    backgroundColor: Colors.surface,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.inkSubtle,
  },
  toggleTextActive: {
    color: Colors.ink,
  },
  fields: {
    gap: Spacing.md,
  },
  errorBox: {
    backgroundColor: Colors.dangerSoft,
    borderRadius: Radius.sm,
    padding: 12,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 13.5,
    lineHeight: 19,
  },
  noticeBox: {
    backgroundColor: Colors.sageSoft,
    borderRadius: Radius.sm,
    padding: 12,
  },
  noticeText: {
    color: Colors.sageDark,
    fontSize: 13.5,
    lineHeight: 19,
  },
  helper: {
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.inkSubtle,
    textAlign: 'center',
    paddingHorizontal: Spacing.sm,
  },
  forgotBtn: {
    alignSelf: 'center',
    paddingVertical: 4,
    marginTop: -6,
  },
  forgotText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: Colors.sageDark,
  },
});
