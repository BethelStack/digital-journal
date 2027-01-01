import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { parseInlineTokens } from '../lib/richText';
import { Colors, Fonts } from '../theme/colors';

interface RichTextViewProps {
  text: string;
  compact?: boolean;
  maxLines?: number;
  onToggleCheckbox?: (lineIndex: number) => void;
}

function InlineRuns({
  text,
  compact,
  checked = false,
}: {
  text: string;
  compact?: boolean;
  checked?: boolean;
}) {
  const tokens = parseInlineTokens(text);
  return (
    <Text style={[compact ? styles.compactBody : styles.body, checked && styles.checkedText]}>
      {tokens.map((tok, i) => (
        <Text
          key={i}
          style={[
            tok.bold && styles.bold,
            tok.italic && styles.italic,
            tok.underline && styles.underline,
            (tok.strike || checked) && styles.strike,
            tok.highlight && styles.highlight,
          ]}
        >
          {tok.text}
        </Text>
      ))}
    </Text>
  );
}

export function RichTextView({
  text,
  compact = false,
  maxLines,
  onToggleCheckbox,
}: RichTextViewProps) {
  const allLines = text.split('\n');
  const lines = maxLines ? allLines.slice(0, maxLines) : allLines;
  const truncated = maxLines ? allLines.length > maxLines : false;

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      {lines.map((rawLine, idx) => {
        if (rawLine.trim() === '---') {
          return <View key={idx} style={styles.divider} />;
        }

        if (rawLine.trim().length === 0) {
          return <View key={idx} style={compact ? styles.blankCompact : styles.blank} />;
        }

        const indentMatch = rawLine.match(/^(\s*)/);
        const indentSpaces = indentMatch ? indentMatch[1].length : 0;
        const indentPx = Math.min(4, Math.floor(indentSpaces / 2)) * (compact ? 10 : 16);
        const line = rawLine.slice(indentSpaces);

        // Checkbox
        const checkMatch = line.match(/^\[( |x|X)\]\s+(.*)$/);
        if (checkMatch) {
          const isChecked = checkMatch[1].toLowerCase() === 'x';
          const content = checkMatch[2];
          return (
            <Pressable
              key={idx}
              disabled={!onToggleCheckbox}
              onPress={() => onToggleCheckbox?.(idx)}
              style={[styles.row, { paddingLeft: indentPx }]}
            >
              <Ionicons
                name={isChecked ? 'checkbox' : 'square-outline'}
                size={compact ? 14 : 18}
                color={isChecked ? Colors.sageDark : Colors.inkMuted}
                style={styles.checkIcon}
              />
              <View style={styles.flex}>
                <InlineRuns text={content} compact={compact} checked={isChecked} />
              </View>
            </Pressable>
          );
        }

        // Heading
        const headingMatch = line.match(/^#{1,2}\s+(.*)$/);
        if (headingMatch) {
          return (
            <Text
              key={idx}
              style={[
                compact ? styles.headingCompact : styles.heading,
                { paddingLeft: indentPx },
              ]}
            >
              {headingMatch[1]}
            </Text>
          );
        }

        // Blockquote
        const quoteMatch = line.match(/^>\s+(.*)$/);
        if (quoteMatch) {
          return (
            <View
              key={idx}
              style={[styles.quoteLine, { marginLeft: indentPx }]}
            >
              <InlineRuns text={quoteMatch[1]} compact={compact} />
            </View>
          );
        }

        // Bullet / Dash / Heart / Numbered
        const listMatch = line.match(/^(•|—|♡|\d+\.)\s+(.*)$/);
        if (listMatch) {
          return (
            <View key={idx} style={[styles.row, { paddingLeft: indentPx }]}>
              <Text style={[compact ? styles.markerCompact : styles.marker]}>
                {listMatch[1]}
              </Text>
              <View style={styles.flex}>
                <InlineRuns text={listMatch[2]} compact={compact} />
              </View>
            </View>
          );
        }

        // Regular line
        return (
          <View key={idx} style={{ paddingLeft: indentPx }}>
            <InlineRuns text={line} compact={compact} />
          </View>
        );
      })}
      {truncated ? (
        <Text style={styles.ellipsis}>…</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 5,
  },
  containerCompact: {
    gap: 2.5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  flex: {
    flex: 1,
  },
  checkIcon: {
    marginTop: 2,
  },
  body: {
    fontSize: 15.5,
    lineHeight: 23,
    color: Colors.ink,
  },
  compactBody: {
    fontSize: 12.5,
    lineHeight: 17.5,
    color: Colors.ink,
  },
  bold: {
    fontWeight: '700',
  },
  italic: {
    fontStyle: 'italic',
  },
  underline: {
    textDecorationLine: 'underline',
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  highlight: {
    backgroundColor: '#F6E8A6',
    color: Colors.ink,
  },
  checkedText: {
    color: Colors.inkSubtle,
  },
  heading: {
    fontFamily: Fonts.serif,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
    color: Colors.ink,
    marginTop: 2,
  },
  headingCompact: {
    fontFamily: Fonts.serif,
    fontSize: 14.5,
    lineHeight: 19,
    fontWeight: '700',
    color: Colors.ink,
  },
  quoteLine: {
    borderLeftWidth: 2.5,
    borderLeftColor: Colors.sage,
    paddingLeft: 10,
    paddingVertical: 2,
  },
  marker: {
    fontSize: 15,
    lineHeight: 23,
    color: Colors.inkMuted,
    fontWeight: '600',
    minWidth: 16,
  },
  markerCompact: {
    fontSize: 12.5,
    lineHeight: 17.5,
    color: Colors.inkMuted,
    fontWeight: '600',
    minWidth: 13,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderStrong,
    marginVertical: 4,
  },
  blank: {
    height: 6,
  },
  blankCompact: {
    height: 3,
  },
  ellipsis: {
    fontSize: 12,
    color: Colors.inkSubtle,
  },
});
