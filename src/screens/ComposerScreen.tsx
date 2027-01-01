import React, { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputSelectionChangeEvent,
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
import {
  adjustIndent,
  applyInlineFormat,
  applyListPrefix,
  handleSmartNewline,
  insertDivider,
  JOURNAL_PROMPTS,
  toggleCheckboxLine,
  type InlineFormat,
  type ListStyle,
  type SelectionRange,
} from '../lib/richText';
import { Colors, Fonts, MOOD_OPTIONS, Radius, Spacing, type MoodKey } from '../theme/colors';
import type { Collection } from '../types/models';
import { Input } from '../components/Input';
import { VideoPreview, VoiceNotePlayer } from '../components/MediaPlayers';
import { CameraModal, type CapturedMedia } from '../components/CameraModal';
import { FormatToolbar } from '../components/FormatToolbar';
import { RichTextView } from '../components/RichTextView';

interface ComposerScreenProps {
  onSaved: () => void;
  onCancel: () => void;
}

export function ComposerScreen({ onSaved, onCancel }: ComposerScreenProps) {
  const { user, activeSpace } = useAuth();
  const bodyInputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  const [nowStamp] = useState(() => new Date());

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [selection, setSelection] = useState<SelectionRange>({ start: 0, end: 0 });
  const [previewMode, setPreviewMode] = useState(false);

  const [mood, setMood] = useState<MoodKey | null>(null);
  const [showLink, setShowLink] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [showQuote, setShowQuote] = useState(false);
  const [noteQuote, setNoteQuote] = useState('');
  const [noteQuoteSource, setNoteQuoteSource] = useState('');
  const [showPrompts, setShowPrompts] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [tagsRaw, setTagsRaw] = useState('');
  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const [media, setMedia] = useState<LocalMediaDraft[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 300);

  const dateLabel = useMemo(
    () =>
      nowStamp.toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    [nowStamp],
  );
  const timeLabel = useMemo(
    () => nowStamp.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    [nowStamp],
  );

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

  function handleSelectionChange(event: TextInputSelectionChangeEvent) {
    setSelection(event.nativeEvent.selection);
  }

  function handleBodyChange(next: string) {
    const smart = handleSmartNewline(body, next);
    setBody(smart);
  }

  function runInline(format: InlineFormat) {
    setPreviewMode(false);
    const result = applyInlineFormat(body, selection, format);
    setBody(result.text);
    setSelection(result.selection);
    setTimeout(() => bodyInputRef.current?.focus(), 20);
  }

  function runList(style: ListStyle) {
    setPreviewMode(false);
    const result = applyListPrefix(body, selection, style);
    setBody(result.text);
    setSelection(result.selection);
    setTimeout(() => bodyInputRef.current?.focus(), 20);
  }

  function runIndent(dir: 'in' | 'out') {
    setPreviewMode(false);
    const result = adjustIndent(body, selection, dir);
    setBody(result.text);
    setSelection(result.selection);
  }

  function runDivider() {
    setPreviewMode(false);
    const result = insertDivider(body, selection);
    setBody(result.text);
    setSelection(result.selection);
  }

  function insertPrompt(prompt: string) {
    setPreviewMode(false);
    setTitle((prev) => (prev.trim() ? prev : prompt));
    setShowPrompts(false);
    setTimeout(() => bodyInputRef.current?.focus(), 20);
  }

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

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Minimal top header matching reference: <  |  Date/Time pill  |  Done */}
      <View style={styles.topBar}>
        <Pressable onPress={onCancel} style={styles.circleBtn}>
          <Ionicons name="chevron-back" size={20} color={Colors.ink} />
        </Pressable>

        <View style={styles.datePill}>
          <Text style={styles.dateText}>{dateLabel}</Text>
          <Text style={styles.timeText}>{timeLabel}</Text>
        </View>

        <Pressable
          onPress={handleSave}
          disabled={saving}
          style={({ pressed }) => [styles.donePill, pressed && styles.pressed]}
        >
          <Text style={styles.doneText}>{saving ? '...' : 'Done'}</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Attached media sits cleanly at the top with corner × button */}
        {media.length > 0 ? (
          <View style={styles.mediaStack}>
            {media.map((item) => (
              <View key={item.id} style={styles.mediaCard}>
                {item.kind === 'image' ? (
                  <Image
                    source={{ uri: item.uri }}
                    style={styles.previewImage}
                    resizeMode="cover"
                  />
                ) : item.kind === 'video' ? (
                  <VideoPreview uri={item.uri} height={210} />
                ) : (
                  <VoiceNotePlayer uri={item.uri} durationMs={item.durationMs} />
                )}
                <Pressable
                  onPress={() => removeMedia(item.id)}
                  style={styles.mediaRemoveBtn}
                >
                  <Ionicons name="close" size={16} color={Colors.white} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {/* Clean Title + Rich Text Canvas */}
        <View style={styles.canvas}>
          <TextInput
            placeholder="Title (optional)"
            placeholderTextColor={Colors.inkSubtle}
            value={title}
            onChangeText={setTitle}
            style={styles.titleInput}
          />

          {previewMode ? (
            <Pressable
              onPress={() => setPreviewMode(false)}
              style={styles.previewCanvas}
            >
              {body.trim() ? (
                <RichTextView
                  text={body}
                  onToggleCheckbox={(lineIdx) =>
                    setBody((cur) => toggleCheckboxLine(cur, lineIdx))
                  }
                />
              ) : (
                <Text style={styles.previewEmpty}>
                  Tap here to start writing...
                </Text>
              )}
            </Pressable>
          ) : (
            <TextInput
              ref={bodyInputRef}
              placeholder="Write your thoughts... use the bar below for bold, italic, checkboxes, bullets, numbers, highlights & more."
              placeholderTextColor={Colors.inkSubtle}
              value={body}
              onChangeText={handleBodyChange}
              onSelectionChange={handleSelectionChange}
              multiline
              textAlignVertical="top"
              style={styles.bodyInput}
            />
          )}
        </View>

        {/* Quick gentle pills: + Add prompt | Preview toggle | Quick attach */}
        <View style={styles.helperRow}>
          <Pressable
            onPress={() => setShowPrompts((p) => !p)}
            style={styles.softPill}
          >
            <Ionicons name="add" size={14} color={Colors.inkMuted} />
            <Text style={styles.softPillText}>Add prompt</Text>
          </Pressable>

          <Pressable
            onPress={() => setPreviewMode((p) => !p)}
            style={[styles.softPill, previewMode && styles.softPillActive]}
          >
            <Ionicons
              name={previewMode ? 'create-outline' : 'eye-outline'}
              size={14}
              color={previewMode ? Colors.white : Colors.inkMuted}
            />
            <Text
              style={[
                styles.softPillText,
                previewMode && styles.softPillTextActive,
              ]}
            >
              {previewMode ? 'Edit' : 'Preview'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setCameraOpen(true)}
            style={styles.softPill}
          >
            <Ionicons name="camera-outline" size={14} color={Colors.inkMuted} />
            <Text style={styles.softPillText}>Camera</Text>
          </Pressable>

          <Pressable
            onPress={() => pickFromLibrary('video')}
            style={styles.softPill}
          >
            <Ionicons name="videocam-outline" size={14} color={Colors.inkMuted} />
            <Text style={styles.softPillText}>Video</Text>
          </Pressable>

          <Pressable
            onPress={toggleRecording}
            style={[
              styles.softPill,
              recorderState.isRecording && styles.recordingPill,
            ]}
          >
            <Ionicons
              name={recorderState.isRecording ? 'stop-circle-outline' : 'mic-outline'}
              size={14}
              color={recorderState.isRecording ? Colors.danger : Colors.inkMuted}
            />
            <Text
              style={[
                styles.softPillText,
                recorderState.isRecording && styles.recordingText,
              ]}
            >
              {recorderState.isRecording
                ? formatDuration(recorderState.durationMillis)
                : 'Voice'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setIsPinned((prev) => !prev)}
            style={[styles.softPill, isPinned && styles.softPillActive]}
          >
            <Ionicons
              name={isPinned ? 'pin' : 'pin-outline'}
              size={14}
              color={isPinned ? Colors.white : Colors.inkMuted}
            />
            <Text
              style={[
                styles.softPillText,
                isPinned && styles.softPillTextActive,
              ]}
            >
              {isPinned ? 'Pinned' : 'Pin'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setShowDetails((prev) => !prev)}
            style={[styles.softPill, showDetails && styles.softPillActive]}
          >
            <Ionicons
              name="ellipsis-horizontal"
              size={14}
              color={showDetails ? Colors.white : Colors.inkMuted}
            />
            <Text
              style={[
                styles.softPillText,
                showDetails && styles.softPillTextActive,
              ]}
            >
              More
            </Text>
          </Pressable>
        </View>

        {/* Optional Prompt Picker */}
        {showPrompts ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Gentle prompts (optional)</Text>
            {JOURNAL_PROMPTS.map((prompt) => (
              <Pressable
                key={prompt}
                onPress={() => insertPrompt(prompt)}
                style={styles.promptItem}
              >
                <Text style={styles.promptText}>{prompt}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* Optional Details: Link, Quote/Verse, Mood, Collection, Tags */}
        {showDetails ? (
          <View style={styles.detailsStack}>
            <View style={styles.helperRow}>
              <Pressable
                onPress={() => setShowLink((prev) => !prev)}
                style={[styles.softPill, showLink && styles.softPillActive]}
              >
                <Ionicons
                  name="link-outline"
                  size={14}
                  color={showLink ? Colors.white : Colors.inkMuted}
                />
                <Text
                  style={[
                    styles.softPillText,
                    showLink && styles.softPillTextActive,
                  ]}
                >
                  Save link
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setShowQuote((prev) => !prev)}
                style={[styles.softPill, showQuote && styles.softPillActive]}
              >
                <Ionicons
                  name="chatbox-ellipses-outline"
                  size={14}
                  color={showQuote ? Colors.white : Colors.inkMuted}
                />
                <Text
                  style={[
                    styles.softPillText,
                    showQuote && styles.softPillTextActive,
                  ]}
                >
                  Quote / verse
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
              <Text style={styles.cardLabel}>Mood (optional)</Text>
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
                      <Text
                        style={[styles.chipText, selected && styles.chipTextSelected]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {collections.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.cardLabel}>Collection (optional)</Text>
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
                        <Text
                          style={[
                            styles.chipText,
                            selected && styles.chipTextSelected,
                          ]}
                        >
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
              placeholder="someday, goals, reflection"
              value={tagsRaw}
              onChangeText={setTagsRaw}
              autoCapitalize="none"
              helper="Separate with commas."
            />
          </View>
        ) : null}
      </ScrollView>

      {/* Floating Rich Text Formatting Toolbar right above the keyboard */}
      <FormatToolbar
        onInline={runInline}
        onList={runList}
        onIndent={runIndent}
        onDivider={runDivider}
        onPickPhoto={() => pickFromLibrary('image')}
        onSave={handleSave}
        saving={saving}
      />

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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 10,
    gap: 10,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datePill: {
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 5,
  },
  dateText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.ink,
  },
  timeText: {
    fontSize: 10.5,
    color: Colors.inkSubtle,
    fontWeight: '500',
  },
  donePill: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  doneText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.ink,
  },
  pressed: {
    opacity: 0.72,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.md + 2,
    paddingBottom: 20,
    gap: 14,
  },
  mediaStack: {
    gap: 10,
  },
  mediaCard: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: 220,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surfaceMuted,
  },
  mediaRemoveBtn: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(28, 32, 36, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvas: {
    gap: 8,
    minHeight: 190,
  },
  titleInput: {
    fontFamily: Fonts.serif,
    fontSize: 22,
    fontWeight: '700',
    color: Colors.ink,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  bodyInput: {
    fontSize: 15.5,
    lineHeight: 24,
    color: Colors.ink,
    minHeight: 160,
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  previewCanvas: {
    minHeight: 160,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  previewEmpty: {
    fontSize: 15,
    color: Colors.inkSubtle,
  },
  helperRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  softPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  softPillActive: {
    backgroundColor: Colors.inkPill,
  },
  softPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  softPillTextActive: {
    color: Colors.white,
  },
  recordingPill: {
    backgroundColor: Colors.dangerSoft,
    borderWidth: 1,
    borderColor: Colors.danger,
  },
  recordingText: {
    color: Colors.danger,
  },
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 10,
  },
  cardLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  promptItem: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  promptText: {
    fontSize: 14,
    color: Colors.ink,
    lineHeight: 20,
  },
  detailsStack: {
    gap: 12,
  },
  section: {
    gap: 8,
  },
  chipRow: {
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  chipSelected: {
    backgroundColor: Colors.inkPill,
  },
  chipEmoji: {
    fontSize: 13,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  chipTextSelected: {
    color: Colors.white,
  },
});
