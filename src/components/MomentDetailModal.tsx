import React from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { extractDomain, formatEntryDate, normalizeUrl } from '../lib/format';
import { Colors, Fonts, MOOD_OPTIONS, Radius, Spacing } from '../theme/colors';
import type { Moment } from '../types/models';
import { VideoPreview, VoiceNotePlayer } from './MediaPlayers';
import { RichTextView } from './RichTextView';

interface MomentDetailModalProps {
  moment: Moment | null;
  isOwn: boolean;
  showAuthor?: boolean;
  onClose: () => void;
  onTogglePin: (moment: Moment) => void;
  onToggleCheckbox: (moment: Moment, lineIndex: number) => void;
  onDelete: (moment: Moment) => void;
}

export function MomentDetailModal({
  moment,
  isOwn,
  showAuthor = false,
  onClose,
  onTogglePin,
  onToggleCheckbox,
  onDelete,
}: MomentDetailModalProps) {
  if (!moment) return null;

  const moodObj = moment.mood
    ? MOOD_OPTIONS.find((m) => m.key === moment.mood)
    : null;
  const images = (moment.media ?? []).filter((m) => m.kind === 'image' && m.signed_url);
  const videos = (moment.media ?? []).filter((m) => m.kind === 'video' && m.signed_url);
  const audios = (moment.media ?? []).filter((m) => m.kind === 'audio' && m.signed_url);
  const domain = extractDomain(moment.link_url);

  function handleDelete() {
    if (!moment) return;
    if (Platform.OS === 'web') {
      const ok =
        typeof window !== 'undefined' &&
        window.confirm('Delete this moment? This will remove the entry and its media.');
      if (ok) {
        onDelete(moment);
        onClose();
      }
      return;
    }
    Alert.alert(
      'Delete this moment?',
      'This will remove the entry and its attached media.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            onDelete(moment);
            onClose();
          },
        },
      ],
    );
  }

  function handleOpenLink() {
    if (!moment?.link_url) return;
    const url = normalizeUrl(moment.link_url);
    Linking.openURL(url).catch(() => {});
  }

  return (
    <Modal
      visible={Boolean(moment)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerMeta}>
              <Text style={styles.date}>{formatEntryDate(moment.recorded_at)}</Text>
              {showAuthor && moment.author_name ? (
                <Text style={styles.author}>by {moment.author_name}</Text>
              ) : null}
            </View>
            <View style={styles.headerActions}>
              {isOwn ? (
                <Pressable
                  onPress={() => onTogglePin(moment)}
                  style={[styles.iconBtn, moment.is_pinned && styles.iconBtnActive]}
                >
                  <Ionicons
                    name={moment.is_pinned ? 'pin' : 'pin-outline'}
                    size={17}
                    color={moment.is_pinned ? Colors.white : Colors.ink}
                  />
                </Pressable>
              ) : null}
              {isOwn ? (
                <Pressable onPress={handleDelete} style={styles.iconBtn}>
                  <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                </Pressable>
              ) : null}
              <Pressable onPress={onClose} style={styles.iconBtn}>
                <Ionicons name="close" size={20} color={Colors.ink} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {moment.title ? <Text style={styles.title}>{moment.title}</Text> : null}

            {images.map((img) => (
              <Image
                key={img.id}
                source={{ uri: img.signed_url }}
                style={styles.image}
                resizeMode="cover"
              />
            ))}

            {videos.map((vid) => (
              <VideoPreview key={vid.id} uri={vid.signed_url!} height={250} />
            ))}

            {audios.map((aud) => (
              <VoiceNotePlayer
                key={aud.id}
                uri={aud.signed_url!}
                durationMs={aud.duration_ms}
              />
            ))}

            {moment.body ? (
              <RichTextView
                text={moment.body}
                onToggleCheckbox={
                  isOwn ? (lineIdx) => onToggleCheckbox(moment, lineIdx) : undefined
                }
              />
            ) : null}

            {moment.note_quote ? (
              <View style={styles.quoteBlock}>
                <Text style={styles.quoteText}>“{moment.note_quote}”</Text>
                {moment.note_quote_source ? (
                  <Text style={styles.quoteSource}>— {moment.note_quote_source}</Text>
                ) : null}
              </View>
            ) : null}

            {moment.link_url ? (
              <Pressable onPress={handleOpenLink} style={styles.linkCard}>
                <View style={styles.linkIconCircle}>
                  <Ionicons name="link-outline" size={18} color={Colors.sageDark} />
                </View>
                <View style={styles.linkCopy}>
                  <Text style={styles.linkLabel} numberOfLines={1}>
                    {moment.link_label || domain || 'Saved link'}
                  </Text>
                  <Text style={styles.linkUrl} numberOfLines={1}>
                    {domain || moment.link_url}
                  </Text>
                </View>
                <Ionicons name="open-outline" size={16} color={Colors.inkSubtle} />
              </Pressable>
            ) : null}

            {moodObj || moment.collection_name || moment.tags.length > 0 ? (
              <View style={styles.chips}>
                {moodObj ? (
                  <View style={styles.chip}>
                    <Text style={styles.chipText}>
                      {moodObj.emoji} {moodObj.label}
                    </Text>
                  </View>
                ) : null}
                {moment.collection_name ? (
                  <View style={[styles.chip, styles.chipSage]}>
                    <Text style={styles.chipTextSage}>{moment.collection_name}</Text>
                  </View>
                ) : null}
                {moment.tags.map((tag) => (
                  <View key={tag} style={styles.chip}>
                    <Text style={styles.chipText}>#{tag}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 32, 36, 0.38)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 640,
    maxHeight: '88%',
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: Spacing.xl,
    gap: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
  },
  headerMeta: {
    flex: 1,
    gap: 2,
  },
  date: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkSubtle,
  },
  author: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.terracotta,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnActive: {
    backgroundColor: Colors.inkPill,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 16,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 24,
    lineHeight: 30,
    color: Colors.ink,
    letterSpacing: -0.3,
  },
  image: {
    width: '100%',
    height: 280,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surfaceMuted,
  },
  body: {
    fontSize: 15.5,
    lineHeight: 24,
    color: Colors.ink,
  },
  quoteBlock: {
    backgroundColor: Colors.surfaceMuted,
    borderLeftWidth: 3,
    borderLeftColor: Colors.sage,
    borderRadius: Radius.sm,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 5,
  },
  quoteText: {
    fontFamily: Fonts.serif,
    fontSize: 16,
    lineHeight: 24,
    fontStyle: 'italic',
    color: Colors.ink,
  },
  quoteSource: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 12,
  },
  linkIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.sageSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkCopy: {
    flex: 1,
    gap: 2,
  },
  linkLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.ink,
  },
  linkUrl: {
    fontSize: 12.5,
    color: Colors.inkSubtle,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
  },
  chip: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  chipSage: {
    backgroundColor: Colors.sageSoft,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: Colors.inkMuted,
  },
  chipTextSage: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.sageDark,
  },
});
