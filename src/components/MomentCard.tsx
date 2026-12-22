import React from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatEntryDate } from '../lib/format';
import { Colors, MOOD_OPTIONS, Radius, Spacing } from '../theme/colors';
import type { Moment } from '../types/models';
import { VideoPreview, VoiceNotePlayer } from './MediaPlayers';

interface MomentCardProps {
  moment: Moment;
  isOwn: boolean;
  showAuthor?: boolean;
  onDelete: (moment: Moment) => void;
}

export function MomentCard({
  moment,
  isOwn,
  showAuthor = false,
  onDelete,
}: MomentCardProps) {
  const moodObj = moment.mood
    ? MOOD_OPTIONS.find((m) => m.key === moment.mood)
    : null;

  const images = (moment.media ?? []).filter((m) => m.kind === 'image' && m.signed_url);
  const videos = (moment.media ?? []).filter((m) => m.kind === 'video' && m.signed_url);
  const audios = (moment.media ?? []).filter((m) => m.kind === 'audio' && m.signed_url);

  function promptDelete() {
    Alert.alert(
      'Delete this moment?',
      'This will remove the entry and its attached media.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => onDelete(moment) },
      ],
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.metaLeft}>
          <Text style={styles.date}>{formatEntryDate(moment.recorded_at)}</Text>
          {showAuthor && moment.author_name ? (
            <Text style={styles.author}>by {moment.author_name}</Text>
          ) : null}
        </View>

        <View style={styles.metaRight}>
          {moodObj ? (
            <View style={styles.moodPill}>
              <Text style={styles.moodEmoji}>{moodObj.emoji}</Text>
              <Text style={styles.moodText}>{moodObj.label}</Text>
            </View>
          ) : null}
          {isOwn ? (
            <Pressable
              onPress={promptDelete}
              hitSlop={10}
              style={styles.moreBtn}
            >
              <Text style={styles.moreText}>•••</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {moment.title ? <Text style={styles.title}>{moment.title}</Text> : null}

      {moment.body ? <Text style={styles.body}>{moment.body}</Text> : null}

      {images.length > 0 ? (
        <View style={styles.imageGrid}>
          {images.map((img) => (
            <Image
              key={img.id}
              source={{ uri: img.signed_url }}
              style={[
                styles.image,
                images.length === 1 ? styles.imageSingle : styles.imageMulti,
              ]}
              resizeMode="cover"
            />
          ))}
        </View>
      ) : null}

      {videos.map((vid) => (
        <VideoPreview key={vid.id} uri={vid.signed_url!} height={220} />
      ))}

      {audios.map((aud) => (
        <VoiceNotePlayer
          key={aud.id}
          uri={aud.signed_url!}
          durationMs={aud.duration_ms}
        />
      ))}

      {moment.note_quote ? (
        <View style={styles.quoteBlock}>
          <Text style={styles.quoteText}>“{moment.note_quote}”</Text>
          {moment.note_quote_source ? (
            <Text style={styles.quoteSource}>— {moment.note_quote_source}</Text>
          ) : null}
        </View>
      ) : null}

      {moment.collection_name || moment.tags.length > 0 ? (
        <View style={styles.footerRow}>
          {moment.collection_name ? (
            <View style={styles.collectionPill}>
              <Text style={styles.collectionText}>{moment.collection_name}</Text>
            </View>
          ) : null}
          {moment.tags.map((tag) => (
            <View key={tag} style={styles.tagPill}>
              <Text style={styles.tagText}>#{tag}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.md + 2,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaLeft: {
    flex: 1,
    gap: 2,
  },
  date: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.inkSubtle,
  },
  author: {
    fontSize: 12,
    color: Colors.terracotta,
    fontWeight: '600',
  },
  metaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  moodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.sageSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  moodEmoji: {
    fontSize: 12,
  },
  moodText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.sageDark,
  },
  moreBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  moreText: {
    fontSize: 13,
    color: Colors.inkSubtle,
    letterSpacing: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 15,
    lineHeight: 23,
    color: Colors.ink,
  },
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  image: {
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceMuted,
  },
  imageSingle: {
    width: '100%',
    height: 240,
  },
  imageMulti: {
    width: '48.5%',
    height: 140,
  },
  quoteBlock: {
    backgroundColor: Colors.backgroundAlt,
    borderLeftWidth: 3,
    borderLeftColor: Colors.sage,
    borderRadius: Radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 4,
  },
  quoteText: {
    fontSize: 14.5,
    lineHeight: 21,
    color: Colors.ink,
    fontStyle: 'italic',
  },
  quoteSource: {
    fontSize: 12.5,
    color: Colors.inkMuted,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 2,
  },
  collectionPill: {
    backgroundColor: Colors.sageSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  collectionText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.sageDark,
  },
  tagPill: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  tagText: {
    fontSize: 11.5,
    color: Colors.inkMuted,
  },
});
