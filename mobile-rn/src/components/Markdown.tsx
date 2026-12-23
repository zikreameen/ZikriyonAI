import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useApp } from '../store';
import { font, radius } from '../theme';

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; level: number; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'code'; lang: string; code: string }
  | { kind: 'quote'; text: string };

function parse(md: string): Block[] {
  const blocks: Block[] = [];
  const lines = md.replace(/\r/g, '').split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = /^```(\w*)/.exec(line);
    if (fence) {
      const lang = fence[1] || 'code';
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      blocks.push({ kind: 'code', lang, code: buf.join('\n') });
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      blocks.push({ kind: 'h', level: h[1].length, text: h[2] });
      i++;
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*+]\s+/, ''));
      blocks.push({ kind: 'ul', items });
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+\.\s+/, ''));
      blocks.push({ kind: 'ol', items });
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push({ kind: 'quote', text: buf.join(' ') });
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|\s*[-*+]\s|\s*\d+\.\s|>)/.test(lines[i])) {
      buf.push(lines[i++]);
    }
    blocks.push({ kind: 'p', text: buf.join(' ') });
  }
  return blocks;
}

/** Inline **bold**, `code` and *italic* -> nested <Text>. */
function Inline({ text, color, codeColor }: { text: string; color: string; codeColor: string }) {
  const parts = useMemo(() => {
    const out: { t: string; b?: boolean; i?: boolean; code?: boolean }[] = [];
    const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push({ t: text.slice(last, m.index) });
      const token = m[0];
      if (token.startsWith('**')) out.push({ t: token.slice(2, -2), b: true });
      else if (token.startsWith('`')) out.push({ t: token.slice(1, -1), code: true });
      else out.push({ t: token.slice(1, -1), i: true });
      last = m.index + token.length;
    }
    if (last < text.length) out.push({ t: text.slice(last) });
    return out;
  }, [text]);

  return (
    <Text style={{ color, fontSize: 14, lineHeight: 21 }}>
      {parts.map((p, idx) => (
        <Text
          key={idx}
          style={{
            fontWeight: p.b ? font.bold : undefined,
            fontStyle: p.i ? 'italic' : undefined,
            fontFamily: p.code ? 'monospace' : undefined,
            color: p.code ? codeColor : color,
            backgroundColor: p.code ? 'rgba(125,211,252,0.12)' : undefined,
          }}
        >
          {p.t}
        </Text>
      ))}
    </Text>
  );
}

export default function Markdown({ children }: { children: string }) {
  const { theme } = useApp();
  const blocks = useMemo(() => parse(children), [children]);

  return (
    <View style={{ gap: 7 }}>
      {blocks.map((b, idx) => {
        if (b.kind === 'code') {
          return (
            <View
              key={idx}
              style={{ backgroundColor: theme.codeBg, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  backgroundColor: 'rgba(255,255,255,0.05)',
                }}
              >
                <Text style={{ color: '#7dd3fc', fontSize: 10, fontWeight: font.bold, letterSpacing: 1, textTransform: 'uppercase' }}>
                  {b.lang}
                </Text>
                <Pressable onPress={() => void Clipboard.setStringAsync(b.code)} hitSlop={8}>
                  <Text style={{ color: '#cbd5e1', fontSize: 11, fontWeight: font.bold }}>Copy</Text>
                </Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Text style={{ color: '#e6edf3', fontFamily: 'monospace', fontSize: 12, lineHeight: 18, padding: 12 }}>
                  {b.code}
                </Text>
              </ScrollView>
            </View>
          );
        }
        if (b.kind === 'h') {
          const size = b.level === 1 ? 20 : b.level === 2 ? 17 : 15;
          return (
            <Text key={idx} style={{ color: theme.text, fontSize: size, fontWeight: font.black, marginTop: 4 }}>
              {b.text}
            </Text>
          );
        }
        if (b.kind === 'ul' || b.kind === 'ol') {
          return (
            <View key={idx} style={{ gap: 4 }}>
              {b.items.map((it, j) => (
                <View key={j} style={{ flexDirection: 'row', gap: 7 }}>
                  <Text style={{ color: theme.text2, fontSize: 14, lineHeight: 21 }}>
                    {b.kind === 'ol' ? `${j + 1}.` : '•'}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Inline text={it} color={theme.text} codeColor={theme.accent} />
                  </View>
                </View>
              ))}
            </View>
          );
        }
        if (b.kind === 'quote') {
          return (
            <View
              key={idx}
              style={{ borderLeftWidth: 3, borderLeftColor: theme.primary, paddingLeft: 10, backgroundColor: theme.surface2, borderRadius: 6, paddingVertical: 6 }}
            >
              <Inline text={b.text} color={theme.text2} codeColor={theme.accent} />
            </View>
          );
        }
        return (
          <View key={idx}>
            <Inline text={b.text} color={theme.text} codeColor={theme.accent} />
          </View>
        );
      })}
    </View>
  );
}
