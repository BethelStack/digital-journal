import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CameraView,
  useCameraPermissions,
  useMicrophonePermissions,
  type CameraMode,
  type CameraRatio,
  type CameraType,
  type FlashMode,
} from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Fonts, Radius, Spacing } from '../theme/colors';
import { VideoPreview } from './MediaPlayers';

export interface CapturedMedia {
  kind: 'image' | 'video';
  uri: string;
  mimeType: string;
  durationMs?: number | null;
}

interface CameraModalProps {
  visible: boolean;
  onClose: () => void;
  onCapture: (media: CapturedMedia) => void;
  onOpenGallery: () => void;
}

const ZOOM_PRESETS = [
  { label: '1×', value: 0 },
  { label: '1.5×', value: 0.12 },
  { label: '2×', value: 0.25 },
  { label: '3×', value: 0.42 },
];

const RATIO_OPTIONS: CameraRatio[] = ['4:3', '16:9', '1:1'];

export function CameraModal({
  visible,
  onClose,
  onCapture,
  onOpenGallery,
}: CameraModalProps) {
  const cameraRef = useRef<CameraView | null>(null);
  const [camPerm, requestCamPerm] = useCameraPermissions();
  const [micPerm, requestMicPerm] = useMicrophonePermissions();

  const [facing, setFacing] = useState<CameraType>('back');
  const [mode, setMode] = useState<CameraMode>('picture');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [torch, setTorch] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [ratio, setRatio] = useState<CameraRatio>('4:3');
  const [zoom, setZoom] = useState(0);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [review, setReview] = useState<CapturedMedia | null>(null);

  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  function resetAndClose() {
    setReview(null);
    setIsRecording(false);
    setRecordSeconds(0);
    setTorch(false);
    onClose();
  }

  function cycleFlash() {
    setFlash((cur) => {
      if (cur === 'off') return 'auto';
      if (cur === 'auto') return facing === 'front' ? 'screen' : 'on';
      return 'off';
    });
  }

  function cycleRatio() {
    setRatio((cur) => {
      const idx = RATIO_OPTIONS.indexOf(cur);
      return RATIO_OPTIONS[(idx + 1) % RATIO_OPTIONS.length];
    });
  }

  async function handleFlip() {
    setFacing((cur) => {
      const next = cur === 'back' ? 'front' : 'back';
      if (next === 'front') setTorch(false);
      return next;
    });
    setZoom(0);
  }

  async function handleTakePhoto() {
    if (!cameraRef.current || !ready || busy) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 1,
        skipProcessing: false,
      });
      if (photo?.uri) {
        setReview({
          kind: 'image',
          uri: photo.uri,
          mimeType: photo.format === 'png' ? 'image/png' : 'image/jpeg',
        });
      }
    } catch (err) {
      Alert.alert(
        'Camera error',
        err instanceof Error ? err.message : 'Could not take photo.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleVideo() {
    if (!cameraRef.current || !ready) return;

    if (isRecording) {
      cameraRef.current.stopRecording();
      setIsRecording(false);
      return;
    }

    if (!micPerm?.granted) {
      const res = await requestMicPerm();
      if (!res.granted) {
        Alert.alert(
          'Microphone needed',
          'Allow microphone access to record video with sound.',
        );
        return;
      }
    }

    setIsRecording(true);
    setRecordSeconds(0);
    try {
      const video = await cameraRef.current.recordAsync({
        maxDuration: 60,
      });
      setIsRecording(false);
      if (video?.uri) {
        setReview({
          kind: 'video',
          uri: video.uri,
          mimeType: 'video/mp4',
          durationMs: Math.max(1, recordSeconds) * 1000,
        });
      }
    } catch (err) {
      setIsRecording(false);
      Alert.alert(
        'Video error',
        err instanceof Error ? err.message : 'Could not record video.',
      );
    }
  }

  function handleConfirm() {
    if (!review) return;
    onCapture(review);
    resetAndClose();
  }

  function formatTimer(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  const flashIcon: React.ComponentProps<typeof Ionicons>['name'] =
    flash === 'off' ? 'flash-off-outline' : flash === 'auto' ? 'flash-outline' : 'flash';

  const aspectHeightStyle =
    ratio === '1:1' ? styles.frameSquare : ratio === '16:9' ? styles.frameTall : styles.frameStandard;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={resetAndClose}
    >
      <View style={styles.root}>
        {!camPerm ? (
          <View style={styles.permissionScreen}>
            <ActivityIndicator color={Colors.sage} size="large" />
          </View>
        ) : !camPerm.granted ? (
          <SafeAreaView style={styles.permissionScreen}>
            <View style={styles.permissionCard}>
              <View style={styles.permissionIcon}>
                <Ionicons name="camera-outline" size={30} color={Colors.sageDark} />
              </View>
              <Text style={styles.permissionTitle}>open the camera</Text>
              <Text style={styles.permissionText}>
                Allow camera access to capture clear photos and short videos straight into
                your journal.
              </Text>
              <Pressable onPress={requestCamPerm} style={styles.allowBtn}>
                <Text style={styles.allowBtnText}>Allow camera</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  resetAndClose();
                  onOpenGallery();
                }}
                style={styles.galleryFallbackBtn}
              >
                <Text style={styles.galleryFallbackText}>Choose from gallery instead</Text>
              </Pressable>
              <Pressable onPress={resetAndClose} style={styles.cancelLink}>
                <Text style={styles.cancelLinkText}>Cancel</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        ) : review ? (
          /* Instant Crystal-Clear Capture Review */
          <SafeAreaView style={styles.reviewRoot}>
            <View style={styles.reviewHeader}>
              <Pressable onPress={() => setReview(null)} style={styles.glassCircle}>
                <Ionicons name="chevron-back" size={22} color={Colors.white} />
              </Pressable>
              <Text style={styles.reviewTitle}>
                {review.kind === 'video' ? 'video preview' : 'looks good?'}
              </Text>
              <View style={styles.spacer38} />
            </View>

            <View style={styles.reviewStage}>
              {review.kind === 'image' ? (
                <Image
                  source={{ uri: review.uri }}
                  style={styles.reviewImage}
                  resizeMode="contain"
                />
              ) : (
                <VideoPreview uri={review.uri} height={420} />
              )}
            </View>

            <View style={styles.reviewFooter}>
              <Pressable
                onPress={() => setReview(null)}
                style={styles.retakeBtn}
              >
                <Ionicons name="refresh-outline" size={18} color={Colors.white} />
                <Text style={styles.retakeText}>Retake</Text>
              </Pressable>
              <Pressable onPress={handleConfirm} style={styles.useBtn}>
                <Ionicons name="checkmark" size={19} color={Colors.ink} />
                <Text style={styles.useText}>
                  {review.kind === 'video' ? 'Use video' : 'Use photo'}
                </Text>
              </Pressable>
            </View>
          </SafeAreaView>
        ) : (
          /* Live Full-Screen Viewfinder */
          <SafeAreaView style={styles.cameraRoot}>
            {/* Top Controls */}
            <View style={styles.topBar}>
              <Pressable onPress={resetAndClose} style={styles.glassCircle}>
                <Ionicons name="close" size={22} color={Colors.white} />
              </Pressable>

              <View style={styles.topPillGroup}>
                <Pressable onPress={cycleFlash} style={styles.topToolBtn}>
                  <Ionicons
                    name={flashIcon}
                    size={18}
                    color={flash === 'off' ? Colors.white : '#FFE08A'}
                  />
                  {flash === 'auto' ? (
                    <Text style={styles.toolMiniLabel}>A</Text>
                  ) : null}
                </Pressable>

                {facing === 'back' && Platform.OS !== 'web' ? (
                  <Pressable
                    onPress={() => setTorch((prev) => !prev)}
                    style={styles.topToolBtn}
                  >
                    <Ionicons
                      name={torch ? 'sunny' : 'sunny-outline'}
                      size={18}
                      color={torch ? '#FFE08A' : Colors.white}
                    />
                  </Pressable>
                ) : null}

                <Pressable onPress={() => setShowGrid((g) => !g)} style={styles.topToolBtn}>
                  <Ionicons
                    name="grid-outline"
                    size={17}
                    color={showGrid ? '#C7DFC2' : Colors.white}
                  />
                </Pressable>

                <Pressable onPress={cycleRatio} style={styles.ratioPill}>
                  <Text style={styles.ratioText}>{ratio}</Text>
                </Pressable>
              </View>
            </View>

            {/* Recording Timer */}
            {isRecording ? (
              <View style={styles.recPill}>
                <View style={styles.recDot} />
                <Text style={styles.recText}>{formatTimer(recordSeconds)}</Text>
              </View>
            ) : null}

            {/* Viewfinder Frame */}
            <View style={styles.stage}>
              <View style={[styles.frame, aspectHeightStyle]}>
                <CameraView
                  ref={cameraRef}
                  style={styles.camera}
                  facing={facing}
                  mode={mode}
                  flash={flash}
                  enableTorch={torch}
                  zoom={zoom}
                  ratio={ratio}
                  mirror={facing === 'front'}
                  onCameraReady={() => setReady(true)}
                />

                {showGrid ? (
                  <View pointerEvents="none" style={styles.gridOverlay}>
                    <View style={[styles.gridLineV, styles.gridV1]} />
                    <View style={[styles.gridLineV, styles.gridV2]} />
                    <View style={[styles.gridLineH, styles.gridH1]} />
                    <View style={[styles.gridLineH, styles.gridH2]} />
                  </View>
                ) : null}

                {/* Zoom Pills */}
                <View style={styles.zoomBar}>
                  {ZOOM_PRESETS.map((z) => {
                    const active = zoom === z.value;
                    return (
                      <Pressable
                        key={z.label}
                        onPress={() => setZoom(z.value)}
                        style={[styles.zoomChip, active && styles.zoomChipActive]}
                      >
                        <Text style={[styles.zoomText, active && styles.zoomTextActive]}>
                          {z.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Mode Switcher */}
            <View style={styles.modeRow}>
              <Pressable
                onPress={() => !isRecording && setMode('picture')}
                style={[styles.modePill, mode === 'picture' && styles.modePillActive]}
              >
                <Text style={[styles.modeText, mode === 'picture' && styles.modeTextActive]}>
                  PHOTO
                </Text>
              </Pressable>
              <Pressable
                onPress={() => !isRecording && setMode('video')}
                style={[styles.modePill, mode === 'video' && styles.modePillActive]}
              >
                <Text style={[styles.modeText, mode === 'video' && styles.modeTextActive]}>
                  VIDEO
                </Text>
              </Pressable>
            </View>

            {/* Bottom Shutter Bar */}
            <View style={styles.bottomBar}>
              <Pressable
                onPress={() => {
                  resetAndClose();
                  onOpenGallery();
                }}
                style={styles.sideAction}
              >
                <View style={styles.glassCircleLg}>
                  <Ionicons name="images-outline" size={22} color={Colors.white} />
                </View>
                <Text style={styles.sideLabel}>Gallery</Text>
              </Pressable>

              <Pressable
                onPress={mode === 'picture' ? handleTakePhoto : handleToggleVideo}
                disabled={busy || !ready}
                style={({ pressed }) => [
                  styles.shutterOuter,
                  pressed && styles.shutterPressed,
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={Colors.white} />
                ) : mode === 'video' ? (
                  <View
                    style={[
                      styles.shutterVideoCore,
                      isRecording && styles.shutterVideoStop,
                    ]}
                  />
                ) : (
                  <View style={styles.shutterPhotoCore} />
                )}
              </Pressable>

              <Pressable onPress={handleFlip} style={styles.sideAction}>
                <View style={styles.glassCircleLg}>
                  <Ionicons name="camera-reverse-outline" size={23} color={Colors.white} />
                </View>
                <Text style={styles.sideLabel}>Flip</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0E100E',
  },
  permissionScreen: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  permissionCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 12,
  },
  permissionIcon: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: Colors.sageSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionTitle: {
    fontFamily: Fonts.serif,
    fontSize: 24,
    color: Colors.ink,
  },
  permissionText: {
    fontSize: 14.5,
    lineHeight: 21,
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  allowBtn: {
    width: '100%',
    backgroundColor: Colors.inkPill,
    paddingVertical: 14,
    borderRadius: Radius.pill,
    alignItems: 'center',
    marginTop: 6,
  },
  allowBtnText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  galleryFallbackBtn: {
    width: '100%',
    backgroundColor: Colors.surfaceMuted,
    paddingVertical: 13,
    borderRadius: Radius.pill,
    alignItems: 'center',
  },
  galleryFallbackText: {
    color: Colors.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  cancelLink: {
    paddingVertical: 6,
  },
  cancelLinkText: {
    fontSize: 13.5,
    color: Colors.inkSubtle,
    fontWeight: '600',
  },
  cameraRoot: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    zIndex: 10,
  },
  glassCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassCircleLg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topPillGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  topToolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    gap: 1,
  },
  toolMiniLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFE08A',
  },
  ratioPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  ratioText: {
    color: Colors.white,
    fontSize: 11.5,
    fontWeight: '700',
  },
  recPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(181, 88, 74, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  recDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.white,
  },
  recText: {
    color: Colors.white,
    fontSize: 12.5,
    fontWeight: '700',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  frame: {
    width: '100%',
    maxWidth: 520,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    backgroundColor: '#161916',
    position: 'relative',
  },
  frameStandard: {
    aspectRatio: 3 / 4,
  },
  frameTall: {
    aspectRatio: 9 / 16,
    maxHeight: '100%',
  },
  frameSquare: {
    aspectRatio: 1,
  },
  camera: {
    flex: 1,
  },
  gridOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  gridV1: { left: '33.33%' },
  gridV2: { left: '66.66%' },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  gridH1: { top: '33.33%' },
  gridH2: { top: '66.66%' },
  zoomBar: {
    position: 'absolute',
    bottom: 14,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 6,
    backgroundColor: 'rgba(14, 16, 14, 0.55)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  zoomChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  zoomChipActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
  zoomText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.85)',
  },
  zoomTextActive: {
    color: Colors.ink,
  },
  modeRow: {
    flexDirection: 'row',
    alignSelf: 'center',
    gap: 8,
    marginBottom: 14,
  },
  modePill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  modePillActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  modeText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  modeTextActive: {
    color: Colors.white,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  sideAction: {
    alignItems: 'center',
    gap: 5,
    width: 68,
  },
  sideLabel: {
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.82)',
    fontWeight: '500',
  },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  shutterPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.9,
  },
  shutterPhotoCore: {
    width: '100%',
    height: '100%',
    borderRadius: 35,
    backgroundColor: Colors.white,
  },
  shutterVideoCore: {
    width: '100%',
    height: '100%',
    borderRadius: 35,
    backgroundColor: '#D95A4A',
  },
  shutterVideoStop: {
    width: 28,
    height: 28,
    borderRadius: 7,
  },
  reviewRoot: {
    flex: 1,
    backgroundColor: '#0E100E',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  reviewTitle: {
    fontFamily: Fonts.serif,
    fontSize: 20,
    color: Colors.white,
  },
  spacer38: {
    width: 40,
  },
  reviewStage: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  reviewImage: {
    width: '100%',
    height: '100%',
    borderRadius: Radius.lg,
  },
  reviewFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  retakeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  retakeText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  useBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
  },
  useText: {
    color: Colors.ink,
    fontSize: 15,
    fontWeight: '700',
  },
});
