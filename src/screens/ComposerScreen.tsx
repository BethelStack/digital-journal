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
import { Ionicons } from '@expo/vector-icons';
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
import { Colors, Fonts, MOOD_OPTIONS, Radius, Spacing, type MoodKey } from '../theme/colors';
import type { Collection } from '../types/models';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { VideoPreview, VoiceNotePlayer } from '../components/MediaPlayers';
import { CameraModal, type CapturedMedia } from '../components/CameraModal';

interface ComposerScreenProps {
  onSaved: () => void;
  onCancel: () => void;
}

export function ComposerScreen({ onSaved, onCancel }: ComposerScreenProps) {
  const { user, activeSpace } = useAuth();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [showLink, setShowLink] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [showQuote, setShowQuote] = useState(false);
  const [noteQuote, setNoteQuote] = useState('');
  const [noteQuoteSource, setNoteQuoteSource] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [tagsRaw, setTagsRaw] = useState('');
  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const [media, setMedia] = useState<LocalMediaDraft[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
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
      quality: 0.95,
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

  function handleCameraCapture(captured: CapturedMedia) {
    setMedia((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: captured.kind,
        uri: captured.uri,
        mimeType: captured.mimeType,
        durationMs: captured.durationMs ?? null,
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
      linkUrl.trim().length > 0 ||
      mood !== null ||
      media.length > 0;

    if (!hasContent) {
      Alert.alert(
        'Add something first',
        'Write a line, pick a mood, attach media, save a link, or add a quote.',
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
        linkUrl,
        linkLabel,
        isPinned,
        tags,
        media,
      });
      setTitle('');
      setBody('');
      setMood(null);
      setNoteQuote('');
      setNoteQuoteSource('');
      setLinkUrl('');
      setLinkLabel('');
      setIsPinned(false);
      setTagsRaw('');
      setMedia([]);
      setCollectionId(null);
      setShowQuote(false);
      setShowLink(false);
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
      ? 'Saving to private journal'
      : `Saving to ${activeSpace.sharedPage?.name ?? 'shared page'}`;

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
            <Text style={styles.title}>new moment</Text>
            <Text style={styles.destination}>{destinationLabel}</Text>
          </View>
          <Pressable onPress={onCancel} style={styles.cancelPill}>
            <Ionicons name="close" size={18} color={Colors.ink} />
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
            placeholder="What's on your mind? Add only what you want to keep..."
            value={body}
            onChangeText={setBody}
            multiline
            style={styles.bodyInput}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Attach (optional)</Text>
          <View style={styles.mediaButtons}>
            <Pressable
              onPress={() => pickFromLibrary('image')}
              style={({ pressed }) => [styles.mediaBtn, pressed && styles.pressed]}
            >
              <Ionicons name="image-outline" size={20} color={Colors.ink} />
              <Text style={styles.mediaBtnText}>Photo</Text>
            </Pressable>
            <Pressable
              onPress={() => setCameraOpen(true)}
              style={({ pressed }) => [styles.mediaBtn, pressed && styles.pressed]}
            >
              <Ionicons name="camera-outline" size={20} color={Colors.ink} />
              <Text style={styles.mediaBtnText}>Camera</Text>
            </Pressable>
            <Pressable
              onPress={() => pickFromLibrary('video')}
              style={({ pressed }) => [styles.mediaBtn, pressed && styles.pressed]}
            >
              <Ionicons name="videocam-outline" size={20} color={Colors.ink} />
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
              <Ionicons
                name={recorderState.isRecording ? 'stop-circle-outline' : 'mic-outline'}
                size={20}
                color={recorderState.isRecording ? Colors.danger : Colors.ink}
              />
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

        <View style={styles.optionalRow}>
          <Pressable
            onPress={() => setShowLink((prev) => !prev)}
            style={[styles.toggleChip, showLink && styles.toggleChipActive]}
          >
            <Ionicons
              name="link-outline"
              size={15}
              color={showLink ? Colors.white : Colors.ink}
            />
            <Text style={[styles.toggleChipText, showLink && styles.toggleChipTextActive]}>
              Save link
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setShowQuote((prev) => !prev)}
            style={[styles.toggleChip, showQuote && styles.toggleChipActive]}
          >
            <Ionicons
              name="chatbox-ellipses-outline"
              size={15}
              color={showQuote ? Colors.white : Colors.ink}
            />
            <Text style={[styles.toggleChipText, showQuote && styles.toggleChipTextActive]}>
              Quote / verse
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setIsPinned((prev) => !prev)}
            style={[styles.toggleChip, isPinned && styles.toggleChipActive]}
          >
            <Ionicons
              name={isPinned ? 'pin' : 'pin-outline'}
              size={15}
              color={isPinned ? Colors.white : Colors.ink}
            />
            <Text style={[styles.toggleChipText, isPinned && styles.toggleChipTextActive]}>
              {isPinned ? 'Pinned' : 'Pin'}
            </Text>
          </Pressable>
        </View>

        {showLink ? (
          <View style={styles.card}>
            <Input
              label="Link URL"
              placeholder="https://maps.app.goo.gl/... or tiktok.com/..."
              value={linkUrl}
              onChangeText={setLinkUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <Input
              label="Short label (optional)"
              placeholder="e.g. Coffee spot, Recipe video"
              value={linkLabel}
              onChangeText={setLinkLabel}
            />
          </View>
        ) : null}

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

        <Input
          label="Tags (optional)"
          placeholder="someday, coffee, reflection"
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

      <CameraModal
        visible={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={handleCameraCapture}
        onOpenGallery={() => pickFromLibrary('image')}
      />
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
    paddingBottom: 60,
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
    fontFamily: Fonts.serif,
    fontSize: 28,
    color: Colors.ink,
    letterSpacing: -0.4,
  },
  destination: {
    fontSize: 13,
    color: Colors.sageDark,
    fontWeight: '600',
  },
  cancelPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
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
    minHeight: 112,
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
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    paddingVertical: 13,
    alignItems: 'center',
    gap: 4,
  },
  mediaBtnRecording: {
    backgroundColor: Colors.dangerSoft,
    borderWidth: 1,
    borderColor: Colors.danger,
  },
  mediaBtnText: {
    fontSize: 12,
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
  optionalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  toggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  toggleChipActive: {
    backgroundColor: Colors.inkPill,
  },
  toggleChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
  },
  toggleChipTextActive: {
    color: Colors.white,
  },
  chipRow: {
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  chipSelected: {
    backgroundColor: Colors.inkPill,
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
    color: Colors.white,
  },
  saveBtn: {
    marginTop: 4,
  },
});
