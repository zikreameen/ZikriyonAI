import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import Markdown from '../src/components/Markdown';
import { Badge, Btn, Empty, Notice, SectionTitle } from '../src/components/ui';
import { useApp } from '../src/store';
import { chatApi, streamChat, type Conversation } from '../src/api';
import { font, radius } from '../src/theme';

type Msg = { id: string; role: 'user' | 'assistant'; content: string; credits?: number; streaming?: boolean; error?: boolean };

const SUGGESTIONS = [
  { icon: 'lightbulb', title: 'Explain a concept', sub: 'Quantum computing, simplified', prompt: 'Explain quantum computing in simple terms with an analogy.' },
  { icon: 'code', title: 'Write some code', sub: 'Python sorting helper', prompt: 'Write a Python function that sorts a list of dictionaries by a given key.' },
  { icon: 'web', title: 'Build a web page', sub: 'Responsive landing page', prompt: 'Create a modern responsive landing page with HTML and CSS.' },
  { icon: 'auto-awesome', title: 'Brainstorm ideas', sub: 'AI productivity concepts', prompt: 'Give me 5 creative ideas for a productivity app that uses AI.' },
] as const;

let seq = 0;
const nid = () => `m${Date.now()}-${seq++}`;

export default function Chat() {
  const { theme, user, refresh } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const listRef = useRef<FlatList<Msg> | null>(null);
  const params = useLocalSearchParams<{ project?: string; c?: string }>();
  const projectId = typeof params.project === 'string' ? params.project : null;

  const loadConversations = useCallback(async () => {
    if (!user) return setConversations([]);
    try {
      const d = await chatApi.conversations();
      setConversations(d.conversations);
    } catch {
      setConversations([]);
    }
  }, [user]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || busy) return;
    setError('');
    setInput('');
    setBusy(true);

    const botId = nid();
    setMessages((prev) => [
      ...prev,
      { id: nid(), role: 'user', content },
      { id: botId, role: 'assistant', content: '', streaming: true },
    ]);

    let acc = '';
    try {
      await streamChat(
        { message: content, conversationId: activeId, projectId: activeId ? undefined : projectId ?? undefined },
        (evt) => {
        if (evt.type === 'meta' && evt.conversationId) setActiveId(evt.conversationId);
        else if (evt.type === 'delta') {
          acc += evt.text;
          setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, content: acc } : m)));
        } else if (evt.type === 'done') {
          setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, streaming: false, credits: evt.credits } : m)));
          void refresh();
          void loadConversations();
        } else if (evt.type === 'error') {
          setMessages((prev) =>
            prev.map((m) => (m.id === botId ? { ...m, streaming: false, error: true, content: evt.message } : m)),
          );
          setError(evt.message);
        }
        },
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Network error';
      setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, streaming: false, error: true, content: msg } : m)));
      setError(msg);
    } finally {
      setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, streaming: false } : m)));
      setBusy(false);
    }
  }

  async function openConversation(id: string) {
    setDrawer(false);
    setActiveId(id);
    try {
      const d = await chatApi.history(id);
      setMessages(
        d.messages
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .map((m) => ({ id: m.id, role: m.role as 'user' | 'assistant', content: m.content, credits: m.credits })),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open chat');
    }
  }

  return (
    <LinearGradient colors={[theme.grad1, theme.grad2, theme.grad3]} style={{ flex: 1 }}>
      {/* header */}
      <View
        style={{
          paddingTop: insets.top + 6,
          paddingBottom: 10,
          paddingHorizontal: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
        }}
      >
        <Pressable onPress={() => setDrawer(true)} hitSlop={10} style={{ padding: 6 }}>
          <MaterialIcons name="menu" size={24} color={theme.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.text, fontSize: 16, fontWeight: font.black, letterSpacing: -0.3 }}>Zikriyon AI</Text>
          <Text style={{ color: theme.text3, fontSize: 10, fontWeight: font.bold, letterSpacing: 1 }}>
            THE ELEMENT OF INTELLIGENCE
          </Text>
        </View>
        <Pressable onPress={() => router.push('/billing')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <MaterialIcons name="bolt" size={16} color={theme.primary} />
          <Text style={{ color: theme.primary, fontWeight: font.black, fontSize: 13 }}>
            {(user?.credits ?? 0).toLocaleString('en-IN')}
          </Text>
        </Pressable>
        <Pressable onPress={() => router.push('/settings')} hitSlop={10} style={{ padding: 6 }}>
          <MaterialIcons name="tune" size={22} color={theme.text2} />
        </Pressable>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {messages.length === 0 ? (
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 24 }}>
            <View style={{ alignItems: 'center', gap: 10, marginTop: 12 }}>
              <Text style={{ fontSize: 30, fontWeight: font.black, color: theme.text, letterSpacing: -1 }}>Zikriyon AI</Text>
              <Text style={{ color: theme.text2, fontSize: 14, textAlign: 'center', lineHeight: 21, maxWidth: 320 }}>
                Writing, coding, analysis aur creative kaam ke liye. Kisi bhi bhasha me poocho.
              </Text>
              <Badge text="Online & Ready" tone="ok" />
            </View>
            <SectionTitle>Try these</SectionTitle>
            <View style={{ gap: 9 }}>
              {SUGGESTIONS.map((s) => (
                <Pressable
                  key={s.title}
                  onPress={() => void send(s.prompt)}
                  style={{
                    flexDirection: 'row',
                    gap: 11,
                    alignItems: 'center',
                    backgroundColor: theme.surfaceSolid,
                    borderColor: theme.border,
                    borderWidth: 1,
                    borderRadius: radius.lg,
                    padding: 13,
                  }}
                >
                  <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialIcons name={s.icon as never} size={18} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.text, fontWeight: font.bold, fontSize: 14 }}>{s.title}</Text>
                    <Text style={{ color: theme.text3, fontSize: 12, marginTop: 2 }}>{s.sub}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: 14, gap: 14, paddingBottom: 20 }}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            renderItem={({ item }) => {
              const mine = item.role === 'user';
              return (
                <View style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                  <View
                    style={{
                      maxWidth: '92%',
                      backgroundColor: mine ? theme.primary : theme.surfaceSolid,
                      borderColor: item.error ? theme.err : theme.border,
                      borderWidth: 1,
                      borderRadius: radius.xl,
                      borderBottomRightRadius: mine ? 6 : radius.xl,
                      borderBottomLeftRadius: mine ? radius.xl : 6,
                      paddingHorizontal: 14,
                      paddingVertical: 11,
                    }}
                  >
                    {mine ? (
                      <Text style={{ color: '#fff', fontSize: 14.5, lineHeight: 21 }}>{item.content}</Text>
                    ) : item.content ? (
                      <Markdown>{item.content}</Markdown>
                    ) : (
                      <Text style={{ color: theme.text3, fontSize: 13 }}>Soch raha hoon…</Text>
                    )}
                  </View>
                  {!mine && !item.streaming && item.credits !== undefined ? (
                    <Text style={{ color: theme.text3, fontSize: 10, marginTop: 4 }}>{item.credits} credits</Text>
                  ) : null}
                </View>
              );
            }}
          />
        )}

        {error ? (
          <View style={{ paddingHorizontal: 14 }}>
            <Notice text={error} tone="err" />
          </View>
        ) : null}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: 8,
            margin: 12,
            marginBottom: insets.bottom + 12,
            padding: 8,
            paddingLeft: 14,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: theme.borderStrong,
            backgroundColor: theme.surfaceSolid,
          }}
        >
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask Zikriyon anything…"
            placeholderTextColor={theme.text3}
            multiline
            style={{ flex: 1, color: theme.text, fontSize: 15, maxHeight: 120, paddingVertical: 8 }}
          />
          <Pressable
            onPress={() => void send()}
            disabled={busy}
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: busy ? theme.text3 : theme.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name={busy ? 'hourglass-empty' : 'arrow-upward'} size={20} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* drawer */}
      <Modal visible={drawer} animationType="slide" transparent onRequestClose={() => setDrawer(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(8,12,26,0.55)' }} onPress={() => setDrawer(false)} />
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: '82%',
            maxWidth: 330,
            backgroundColor: theme.surfaceSolid,
            paddingTop: insets.top + 14,
            paddingHorizontal: 12,
            borderRightWidth: 1,
            borderRightColor: theme.border,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
            <Text style={{ color: theme.primary, fontSize: 17, fontWeight: font.black }}>Chat History</Text>
            <Pressable onPress={() => setDrawer(false)} hitSlop={10}>
              <MaterialIcons name="close" size={22} color={theme.text2} />
            </Pressable>
          </View>

          <SectionTitle>Account & Billing</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[
              { label: 'Projects', icon: 'folder-special', href: '/projects' },
              { label: 'Wallet', icon: 'account-balance-wallet', href: '/billing' },
              { label: 'API Keys', icon: 'key', href: '/keys' },
              { label: 'Help', icon: 'help', href: '/policies' },
              { label: 'Settings', icon: 'tune', href: '/settings' },
              ...(user?.role === 'ADMIN' ? [{ label: 'Owner', icon: 'admin-panel-settings', href: '/admin' }] : []),
            ].map((n) => (
              <Pressable
                key={n.label}
                onPress={() => {
                  setDrawer(false);
                  router.push(n.href as never);
                }}
                style={{
                  width: '48%',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  padding: 10,
                  borderRadius: 13,
                  backgroundColor: theme.surface2,
                  borderWidth: 1,
                  borderColor: theme.border,
                }}
              >
                <MaterialIcons name={n.icon as never} size={16} color={theme.primary} />
                <Text style={{ color: theme.text, fontSize: 12, fontWeight: font.bold }}>{n.label}</Text>
              </Pressable>
            ))}
          </View>

          <SectionTitle>Your chats</SectionTitle>
          <ScrollView style={{ flex: 1 }}>
            {conversations.length === 0 ? (
              <Empty icon="forum" text={user ? 'Abhi koi chat nahi hai.' : 'Sign in karo to history save hogi.'} />
            ) : (
              conversations.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => void openConversation(c.id)}
                  style={{
                    padding: 10,
                    borderRadius: 11,
                    backgroundColor: activeId === c.id ? theme.primarySoft : 'transparent',
                    marginBottom: 4,
                  }}
                >
                  <Text numberOfLines={1} style={{ color: theme.text, fontSize: 13, fontWeight: font.medium }}>
                    {c.title}
                  </Text>
                  <Text style={{ color: theme.text3, fontSize: 10, marginTop: 2 }}>{c.messages} messages</Text>
                </Pressable>
              ))
            )}
          </ScrollView>

          <View style={{ gap: 8, paddingBottom: insets.bottom + 12 }}>
            <Btn
              label="New Chat"
              icon="add-comment"
              onPress={() => {
                setMessages([]);
                setActiveId(null);
                setDrawer(false);
              }}
            />
            <Btn
              label={user ? 'Sign Out' : 'Sign In'}
              variant="ghost"
              icon={user ? 'logout' : 'login'}
              onPress={() => {
                setDrawer(false);
                router.push(user ? '/settings' : '/login');
              }}
            />
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}
