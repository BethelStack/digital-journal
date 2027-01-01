import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { extractDomain, formatDuration, formatShortDate } from '../lib/format';
import { Colors, Fonts, MOOD_OPTIONS, Radius } from '../theme/colors';
import type { Moment } from '../types/models';
import { RichTextView } from './RichTextView';

interface MomentCardProps {
  moment: Moment;
  index: number;
  showAuthor?: boolean;
  onPress: (moment: Moment) => void;
}

const IMAGE_HEIGHTS = [165, 220, 145, 200, 185, 235];

function pickCardTint(id: string, index: number): string {
  const hash = id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), index);
  return Colors.cardTints[hash % Colors.cardTints.length];
}

export function MomentCard({
  moment,
  index,
  showAuthor = false,
  onPress,
}: MomentCardProps) {
  const tint = pickCardTint(moment.id, index);
  const moodObj = moment.mood
    ? MOOD_OPTIONS.find((m) => m.key === moment.mood)
    : null;

  const firstImage = (moment.media ?? []).find((m) => m.kind === 'image' && m.signed_url);
  const firstVideo = (moment.media ?? []).find((m) => m.kind === 'video' && m.signed_url);
  const firstAudio = (moment.media ?? []).find((m) => m.kind === 'audio' && m.signed_url);
  const imageCount = (moment.media ?? []).filter((m) => m.kind === 'image').length;
  const domain = extractDomain(moment.link_url);

  const imgHeight = IMAGE_HEIGHTS[index % IMAGE_HEIGHTS.length];
  const hasTopMedia = Boolean(firstImage || firstVideo);

  const primaryLabel =
    moment.title?.trim() ||
    moment.link_label?.trim() ||
    (hasTopMedia ? moment.body?.trim() : null);

  const footerText =
    domain ||
    (showAuthor && moment.author_name ? `by ${moment.author_name}` : null) ||
    moment.collection_name ||
    formatShortDate(moment.recorded_at);

  return (
    <Pressable
      onPress={() => onPress(moment)}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: tint },
        pressed && styles.pressed,
      ]}
    >
      {/* Floating white pin badge matching reference pinned note card */}
      {moment.is_pinned ? (
        <View style={styles.pinBadge}>
          <Ionicons name="pin" size={12} color={Colors.ink} />
        </View>
      ) : null}

      {/* Top photo or video thumbnail */}
      {firstImage ? (
        <View style={[styles.mediaFrame, { height: imgHeight }]}>
          <Image
            source={{ uri: firstImage.signed_url }}
            style={styles.mediaImage}
            resizeMode="cover"
          />
          {imageCount > 1 ? (
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>+{imageCount - 1}</Text>
            </View>
          ) : null}
          {firstVideo ? (
            <View style={styles.videoCornerBadge}>
              <Ionicons name="play" size={12} color={Colors.white} />
            </View>
          ) : null}
        </View>
      ) : firstVideo ? (
        <View style={[styles.videoFrame, { height: imgHeight }]}>
          <View style={styles.videoPlayCircle}>
            <Ionicons name="play" size={24} color={Colors.ink} style={styles.playShift} />
          </View>
          <View style={styles.videoLabelRow}>
            <Ionicons name="videocam-outline" size={12} color="rgba(255,255,255,0.85)" />
            <Text style={styles.videoLabelText}>
              {firstVideo.duration_ms ? formatDuration(firstVideo.duration_ms) : 'Video'}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Card copy body */}
      <View style={styles.content}>
        {/* Audio badge if present */}
        {firstAudio ? (
          <View style={styles.audioPill}>
            <Ionicons name="mic" size={13} color={Colors.sageDark} />
            <Text style={styles.audioPillText}>
              Voice · {formatDuration(firstAudio.duration_ms)}
            </Text>
          </View>
        ) : null}

        {/* Editorial quote tile */}
        {moment.note_quote && !hasTopMedia ? (
          <View style={styles.quoteWrap}>
            <Text style={styles.quoteText} numberOfLines={5}>
              “{moment.note_quote}”
            </Text>
            {moment.note_quote_source ? (
              <Text style={styles.quoteSource} numberOfLines={1}>
                — {moment.note_quote_source}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Title / primary caption */}
        {primaryLabel ? (
          <Text
            style={[styles.title, moment.is_pinned && !hasTopMedia && styles.pinnedTitle]}
            numberOfLines={hasTopMedia ? 2 : 3}
          >
            {primaryLabel}
          </Text>
        ) : null}

        {/* Thought body preview for non-media cards */}
        {!hasTopMedia && moment.body ? (
          <RichTextView
            text={moment.body}
            compact
            maxLines={moment.note_quote ? 4 : 9}
          />
        ) : null}

        {/* Link chip when media + link both exist, or standalone link */}
        {domain && !hasTopMedia ? (
          <View style={styles.linkRow}>
            <Ionicons name="link-outline" size={12} color={Colors.inkMuted} />
            <Text style={styles.linkDomain} numberOfLines={1}>
              {domain}
            </Text>
          </View>
        ) : null}

        {/* Compact footer row: domain/collection/date + subtle mood emoji */}
        <View style={styles.footer}>
          <Text style={styles.footerText} numberOfLines={1}>
            {footerText}
          </Text>
          {moodObj ? <Text style={styles.moodEmoji}>{moodObj.emoji}</Text> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  pinBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  mediaFrame: {
    width: '100%',
    padding: 6,
    paddingBottom: 0,
  },
  mediaImage: {
    width: '100%',
    height: '100%',
    borderRadius: Radius.md - 2,
    backgroundColor: Colors.surfaceMuted,
  },
  countBadge: {
    position: 'absolute',
    right: 16,
    top: 16,
    backgroundColor: 'rgba(28, 32, 36, 0.72)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  countBadgeText: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  videoCornerBadge: {
    position: 'absolute',
    left: 16,
    top: 16,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(28, 32, 36, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoFrame: {
    margin: 8,
    marginBottom: 0,
    borderRadius: Radius.md - 2,
    backgroundColor: '#2B302C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoPlayCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playShift: {
    marginLeft: 2,
  },
  videoLabelRow: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  videoLabelText: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: '600',
  },
  content: {
    paddingHorizontal: 11,
    paddingTop: 10,
    paddingBottom: 11,
    gap: 6,
  },
  audioPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  audioPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.sageDark,
  },
  quoteWrap: {
    gap: 4,
    paddingVertical: 2,
  },
  quoteText: {
    fontFamily: Fonts.serif,
    fontSize: 14.5,
    lineHeight: 20,
    fontStyle: 'italic',
    color: Colors.ink,
  },
  quoteSource: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  title: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '600',
    color: Colors.ink,
    letterSpacing: -0.1,
  },
  pinnedTitle: {
    paddingRight: 24,
  },
  body: {
    fontSize: 12.5,
    lineHeight: 18.5,
    color: Colors.ink,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  linkDomain: {
    fontSize: 11.5,
    color: Colors.inkMuted,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 1,
  },
  footerText: {
    flex: 1,
    fontSize: 11.5,
    color: Colors.inkSubtle,
    fontWeight: '500',
  },
  moodEmoji: {
    fontSize: 12,
  },
});
