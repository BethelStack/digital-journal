import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { VideoView, useVideoPlayer } from 'expo-video';
import { formatDuration } from '../lib/format';
import { Colors, Radius } from '../theme/colors';

export function VoiceNotePlayer({
  uri,
  durationMs,
}: {
  uri: string;
  durationMs?: number | null;
}) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  const totalSec =
    status.duration && status.duration > 0
      ? status.duration
      : durationMs
        ? durationMs / 1000
        : 0;
  const currentSec = status.currentTime ?? 0;
  const progress = totalSec > 0 ? Math.min(1, currentSec / totalSec) : 0;

  function togglePlay() {
    if (status.playing) {
      player.pause();
    } else {
      if (totalSec > 0 && currentSec >= totalSec - 0.15) {
        player.seekTo(0);
      }
      player.play();
    }
  }

  return (
    <Pressable onPress={togglePlay} style={styles.audioCard}>
      <View style={styles.playCircle}>
        <Text style={styles.playIcon}>{status.playing ? '❚❚' : '▶'}</Text>
      </View>
      <View style={styles.audioMeta}>
        <Text style={styles.audioTitle}>Voice note</Text>
        <View style={styles.track}>
          <View style={[styles.trackFill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      </View>
      <Text style={styles.durationText}>
        {status.playing
          ? formatDuration(currentSec * 1000)
          : formatDuration(totalSec * 1000)}
      </Text>
    </Pressable>
  );
}

export function VideoPreview({ uri, height = 220 }: { uri: string; height?: number }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });

  return (
    <View style={[styles.videoWrap, { height }]}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls
      />
    </View>
  );
}

const styles = StyleSheet.create({
  audioCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  playCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 1,
  },
  audioMeta: {
    flex: 1,
    gap: 6,
  },
  audioTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
    overflow: 'hidden',
  },
  trackFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.sageDark,
  },
  durationText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.inkMuted,
    minWidth: 36,
    textAlign: 'right',
  },
  videoWrap: {
    width: '100%',
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: '#1E211D',
  },
  video: {
    width: '100%',
    height: '100%',
  },
});
