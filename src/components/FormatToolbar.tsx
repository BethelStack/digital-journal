import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { InlineFormat, ListStyle } from '../lib/richText';
import { Colors, Radius } from '../theme/colors';

interface FormatToolbarProps {
  onInline: (format: InlineFormat) => void;
  onList: (style: ListStyle) => void;
  onIndent: (dir: 'in' | 'out') => void;
  onDivider: () => void;
  onPickPhoto: () => void;
  onSave: () => void;
  saving?: boolean;
}

const LIST_OPTIONS: { style: ListStyle; label: string; icon: string }[] = [
  { style: 'checkbox', label: 'Checkbox', icon: '☐' },
  { style: 'bullet', label: 'Bullet', icon: '•' },
  { style: 'number', label: 'Numbered', icon: '1.' },
  { style: 'dash', label: 'Dash', icon: '—' },
  { style: 'heart', label: 'Heart', icon: '♡' },
  { style: 'quote', label: 'Quote', icon: '❝' },
  { style: 'heading', label: 'Heading', icon: 'H' },
];

export function FormatToolbar({
  onInline,
  onList,
  onIndent,
  onDivider,
  onPickPhoto,
  onSave,
  saving = false,
}: FormatToolbarProps) {
  const [listMenuOpen, setListMenuOpen] = useState(false);

  return (
    <View style={styles.wrap}>
      {/* Floating list-style selector popover (Checkbox / Bullet / Number / Dash / Heart / Quote / Heading) */}
      {listMenuOpen ? (
        <View style={styles.popover}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.popoverRow}
          >
            {LIST_OPTIONS.map((opt) => (
              <Pressable
                key={opt.style}
                onPress={() => {
                  onList(opt.style);
                  setListMenuOpen(false);
                }}
                style={({ pressed }) => [styles.listChip, pressed && styles.pressed]}
              >
                <Text style={styles.listChipIcon}>{opt.icon}</Text>
                <Text style={styles.listChipLabel}>{opt.label}</Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() => {
                onDivider();
                setListMenuOpen(false);
              }}
              style={({ pressed }) => [styles.listChip, pressed && styles.pressed]}
            >
              <Text style={styles.listChipIcon}>―</Text>
              <Text style={styles.listChipLabel}>Divider</Text>
            </Pressable>
          </ScrollView>
        </View>
      ) : null}

      {/* Exact floating pill toolbar + separate circular save arrow button */}
      <View style={styles.barRow}>
        <View style={styles.pill}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillContent}
          >
            <Pressable
              onPress={() => onInline('bold')}
              style={({ pressed }) => [styles.toolBtn, pressed && styles.pressed]}
            >
              <Text style={[styles.glyph, styles.boldGlyph]}>B</Text>
            </Pressable>

            <Pressable
              onPress={() => onInline('underline')}
              style={({ pressed }) => [styles.toolBtn, pressed && styles.pressed]}
            >
              <Text style={[styles.glyph, styles.underlineGlyph]}>U</Text>
            </Pressable>

            <Pressable
              onPress={() => onInline('italic')}
              style={({ pressed }) => [styles.toolBtn, pressed && styles.pressed]}
            >
              <Text style={[styles.glyph, styles.italicGlyph]}>I</Text>
            </Pressable>

            <Pressable
              onPress={() => onInline('strike')}
              style={({ pressed }) => [styles.toolBtn, pressed && styles.pressed]}
            >
              <Text style={[styles.glyph, styles.strikeGlyph]}>S</Text>
            </Pressable>

            <Pressable
              onPress={() => onInline('highlight')}
              style={({ pressed }) => [styles.toolBtn, pressed && styles.pressed]}
            >
              <View style={styles.highlightBadge}>
                <Text style={styles.highlightGlyph}>A</Text>
              </View>
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => setListMenuOpen((prev) => !prev)}
              style={({ pressed }) => [
                styles.toolBtn,
                listMenuOpen && styles.toolBtnActive,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="list-outline"
                size={19}
                color={listMenuOpen ? Colors.white : Colors.ink}
              />
            </Pressable>

            <Pressable
              onPress={() => onList('checkbox')}
              style={({ pressed }) => [styles.toolBtn, pressed && styles.pressed]}
            >
              <Ionicons name="checkbox-outline" size={18} color={Colors.ink} />
            </Pressable>

            <Pressable
              onPress={() => onIndent('out')}
              style={({ pressed }) => [styles.toolBtn, pressed && styles.pressed]}
            >
              <Ionicons name="chevron-back" size={17} color={Colors.ink} />
            </Pressable>

            <Pressable
              onPress={() => onIndent('in')}
              style={({ pressed }) => [styles.toolBtn, pressed && styles.pressed]}
            >
              <Ionicons name="chevron-forward" size={17} color={Colors.ink} />
            </Pressable>

            <Pressable
              onPress={onPickPhoto}
              style={({ pressed }) => [styles.toolBtn, pressed && styles.pressed]}
            >
              <Ionicons name="image-outline" size={19} color={Colors.ink} />
            </Pressable>
          </ScrollView>
        </View>

        <Pressable
          onPress={onSave}
          disabled={saving}
          style={({ pressed }) => [styles.sendBtn, pressed && styles.pressed]}
        >
          {saving ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Ionicons name="arrow-forward" size={20} color={Colors.white} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: Colors.background,
  },
  popover: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    paddingVertical: 6,
    paddingHorizontal: 6,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },
  popoverRow: {
    gap: 6,
    paddingHorizontal: 2,
  },
  listChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  listChipIcon: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.ink,
  },
  listChipLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.ink,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pill: {
    flex: 1,
    height: 48,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  pillContent: {
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 2,
  },
  toolBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolBtnActive: {
    backgroundColor: Colors.inkPill,
  },
  pressed: {
    opacity: 0.65,
  },
  glyph: {
    fontSize: 16,
    color: Colors.ink,
  },
  boldGlyph: {
    fontWeight: '800',
  },
  underlineGlyph: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  italicGlyph: {
    fontStyle: 'italic',
    fontWeight: '600',
  },
  strikeGlyph: {
    fontWeight: '600',
    textDecorationLine: 'line-through',
  },
  highlightBadge: {
    backgroundColor: '#F6E8A6',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  highlightGlyph: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.ink,
  },
  divider: {
    width: 1,
    height: 20,
    backgroundColor: Colors.borderStrong,
    marginHorizontal: 3,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.inkPill,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
});
