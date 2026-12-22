import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useAuth } from '../context/AuthContext';
import { createMoment, fetchCollections, type LocalMediaDraft } from '../lib/api';
import { formatDuration } from '../lib/format';
import { Colors, MOOD_OPTIONS, Radius, Spacing, type MoodKey } from '../theme/colors';
import type { Collection } from '../types/models';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { VideoPreview, VoiceNotePlayer } from '../components/MediaPlayers';

interface ComposerScreenProps {
  onSaved: () => void;
  onCancel: () => void;
}

export function ComposerScreen({ onSaved, onCancel }: ComposerScreenProps) {
  const { user, activeSpace } = useAuth();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [showQuote, setShowQuote] = useState(false);
  const [noteQuote, setNoteQuote] = useState('');
  const [noteQuoteSource, setNoteQuoteSource] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const [media, setMedia] = useState<LocalMediaDraft[]>([]);
  const [saving, setSaving] = useState(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 300);

  useEffect(() => {
    let active = true;
    fetchCollections(activeSpace)
      .then((list) => {
        if (active) setCollections(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeSpace]);

  async function pickFromLibrary(kind: 'image' | 'video') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Permission needed',
        'Please allow photo library access so you can attach memories.',
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: kind === 'image' ? ['images'] : ['videos'],
      quality: 0.85,
      allowsMultipleSelection: kind === 'image',
      selectionLimit: kind === 'image' ? 4 : 1,
    });

    if (result.canceled || !result.assets.length) return;

    const drafts: LocalMediaDraft[] = result.assets.map((asset) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      kind,
      uri: asset.uri,
      mimeType: asset.mimeType || (kind === 'image' ? 'image/jpeg' : 'video/mp4'),
      durationMs: asset.duration ?? null,
    }));
    setMedia((prev) => [...prev, ...drafts]);
  }

  async function capturePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Please allow camera access to take a photo.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setMedia((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: 'image',
        uri: asset.uri,
        mimeType: asset.mimeType || 'image/jpeg',
      },
    ]);
  }

  async function toggleRecording() {
    try {
      if (recorderState.isRecording) {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false });
        if (recorder.uri) {
          setMedia((prev) => [
            ...prev,
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              kind: 'audio',
              uri: recorder.uri!,
              mimeType: 'audio/m4a',
              durationMs: recorderState.durationMillis,
            },
          ]);
        }
        return;
      }

      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Microphone needed',
          'Please allow microphone access to record voice notes.',
        );
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      Alert.alert(
        'Recording error',
        err instanceof Error ? err.message : 'Could not record audio.',
      );
    }
  }

  function removeMedia(id: string) {
    setMedia((prev) => prev.filter((m) => m.id !== id));
  }

  async function handleSave() {
    if (!user) return;
    const hasContent =
      title.trim().length > 0 ||
      body.trim().length > 0 ||
      noteQuote.trim().length > 0 ||
      mood !== null ||
      media.length > 0;

    if (!hasContent) {
      Alert.alert(
        'Add something first',
        'Write a line, pick a mood, attach media, or save a short note.',
      );
      return;
    }

    if (recorderState.isRecording) {
      Alert.alert('Stop recording first', 'Finish your voice note before saving.');
      return;
    }

    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim().replace(/^#/, '').toLowerCase())
      .filter(Boolean)
      .slice(0, 8);

    setSaving(true);
    try {
      await createMoment(user.id, {
        space: activeSpace,
        collectionId,
        title,
        body,
        mood,
        noteQuote,
        noteQuoteSource,
        tags,
        media,
      });
      setTitle('');
      setBody('');
      setMood(null);
      setNoteQuote('');
      setNoteQuoteSource('');
      setTagsRaw('');
      setMedia([]);
      setCollectionId(null);
      setShowQuote(false);
      onSaved();
    } catch (err) {
      Alert.alert(
        'Could not save moment',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  const destinationLabel =
    activeSpace.type === 'private'
      ? 'Saving to Private journal'
      : `Saving to ${activeSpace.sharedPage?.name ?? 'Shared page'}`;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>New moment</Text>
            <Text style={styles.destination}>{destinationLabel}</Text>
          </View>
          <Pressable onPress={onCancel} style={styles.cancelPill}>
            <Text style={styles.cancelText}>Close</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Input
            placeholder="Optional title"
            value={title}
            onChangeText={setTitle}
            style={styles.titleInput}
          />
          <Input
            placeholder="What's on your mind today? Add only what you feel like keeping..."
            value={body}
            onChangeText={setBody}
            multiline
            style={styles.bodyInput}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Attach media (optional)</Text>
          <View style={styles.mediaButtons}>
            <Pressable
              onPress={() => pickFromLibrary('image')}
              style={({ pressed }) => [styles.mediaBtn, pressed && styles.pressed]}
            >
              <Text style={styles.mediaBtnEmoji}>🖼️</Text>
              <Text style={styles.mediaBtnText}>Photo</Text>
            </Pressable>
            <Pressable
              onPress={capturePhoto}
              style={({ pressed }) => [styles.mediaBtn, pressed && styles.pressed]}
            >
              <Text style={styles.mediaBtnEmoji}>📷</Text>
              <Text style={styles.mediaBtnText}>Camera</Text>
            </Pressable>
            <Pressable
              onPress={() => pickFromLibrary('video')}
              style={({ pressed }) => [styles.mediaBtn, pressed && styles.pressed]}
            >
              <Text style={styles.mediaBtnEmoji}>🎬</Text>
              <Text style={styles.mediaBtnText}>Video</Text>
            </Pressable>
            <Pressable
              onPress={toggleRecording}
              style={({ pressed }) => [
                styles.mediaBtn,
                recorderState.isRecording && styles.mediaBtnRecording,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.mediaBtnEmoji}>
                {recorderState.isRecording ? '⏹️' : '🎙️'}
              </Text>
              <Text
                style={[
                  styles.mediaBtnText,
                  recorderState.isRecording && styles.recordingText,
                ]}
              >
                {recorderState.isRecording
                  ? formatDuration(recorderState.durationMillis)
                  : 'Voice'}
              </Text>
            </Pressable>
          </View>

          {media.length > 0 ? (
            <View style={styles.previewList}>
              {media.map((item) => (
                <View key={item.id} style={styles.previewItem}>
                  {item.kind === 'image' ? (
                    <Image source={{ uri: item.uri }} style={styles.previewImage} />
                  ) : item.kind === 'video' ? (
                    <VideoPreview uri={item.uri} height={180} />
                  ) : (
                    <VoiceNotePlayer uri={item.uri} durationMs={item.durationMs} />
                  )}
                  <Pressable
                    onPress={() => removeMedia(item.id)}
                    style={styles.removeBtn}
                  >
                    <Text style={styles.removeBtnText}>Remove</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Mood (optional)</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {MOOD_OPTIONS.map((opt) => {
              const selected = mood === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setMood(selected ? null : opt.key)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={styles.chipEmoji}>{opt.emoji}</Text>
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {collections.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Collection (optional)</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {collections.map((col) => {
                const selected = collectionId === col.id;
                return (
                  <Pressable
                    key={col.id}
                    onPress={() => setCollectionId(selected ? null : col.id)}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {col.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <Pressable
          onPress={() => setShowQuote((prev) => !prev)}
          style={styles.quoteToggle}
        >
          <Text style={styles.quoteToggleText}>
            {showQuote
              ? '− Hide optional quote or verse'
              : '+ Add a quote, verse, or saved line (optional)'}
          </Text>
        </Pressable>

        {showQuote ? (
          <View style={styles.card}>
            <Input
              label="Quote or verse"
              placeholder="Write a line you want to remember..."
              value={noteQuote}
              onChangeText={setNoteQuote}
              multiline
            />
            <Input
              label="Source (optional)"
              placeholder="Book, verse reference, or person"
              value={noteQuoteSource}
              onChangeText={setNoteQuoteSource}
            />
          </View>
        ) : null}

        <Input
          label="Tags (optional)"
          placeholder="morning, family, reflection"
          value={tagsRaw}
          onChangeText={setTagsRaw}
          autoCapitalize="none"
          helper="Separate with commas."
        />

        <Button
          title={saving ? 'Saving...' : 'Save moment'}
          onPress={handleSave}
          loading={saving}
          style={styles.saveBtn}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.lg,
    paddingBottom: 112,
    gap: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.4,
  },
  destination: {
    fontSize: 13,
    color: Colors.sageDark,
    fontWeight: '600',
  },
  cancelPill: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: '600',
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
  titleInput: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    borderRadius: 0,
    paddingHorizontal: 4,
    fontSize: 17,
    fontWeight: '600',
  },
  bodyInput: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    paddingHorizontal: 4,
    minHeight: 130,
  },
  section: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkMuted,
    letterSpacing: 0.2,
  },
  mediaButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  mediaBtn: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 4,
  },
  mediaBtnRecording: {
    backgroundColor: Colors.dangerSoft,
    borderColor: Colors.danger,
  },
  mediaBtnEmoji: {
    fontSize: 18,
  },
  mediaBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.ink,
  },
  recordingText: {
    color: Colors.danger,
  },
  pressed: {
    opacity: 0.8,
  },
  previewList: {
    gap: 10,
    marginTop: 4,
  },
  previewItem: {
    gap: 6,
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceMuted,
  },
  removeBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  removeBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.danger,
  },
  chipRow: {
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  chipSelected: {
    backgroundColor: Colors.sageSoft,
    borderColor: Colors.sage,
  },
  chipEmoji: {
    fontSize: 14,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  chipTextSelected: {
    color: Colors.sageDark,
  },
  quoteToggle: {
    paddingVertical: 6,
  },
  quoteToggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.sageDark,
  },
  saveBtn: {
    marginTop: 4,
  },
});
