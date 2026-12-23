import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Btn, Card, Empty, Field, Notice, SectionTitle } from '../src/components/ui';
import { useApp } from '../src/store';
import { projectsApi, type Project } from '../src/api';
import { font } from '../src/theme';

export default function Projects() {
  const { theme, user } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [chats, setChats] = useState<{ id: string; title: string; messages: number }[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setProjects((await projectsApi.list()).projects);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Load fail');
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function create() {
    if (!name.trim()) return;
    try {
      await projectsApi.create(name.trim());
      setName('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Create fail');
    }
  }

  async function open(id: string) {
    setOpenId(id);
    try {
      setChats((await projectsApi.chats(id)).chats);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Load fail');
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.grad1 }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn label="" variant="ghost" icon="arrow-back" onPress={() => router.back()} style={{ paddingHorizontal: 12 }} />
        <Text style={{ color: theme.text, fontSize: 20, fontWeight: font.black }}>Projects</Text>
      </View>

      <Text style={{ color: theme.text2, fontSize: 12.5 }}>Chats ko kaam ke hisaab se group karo — jaise Claude/ChatGPT me.</Text>

      {error ? <Notice text={error} tone="err" /> : null}
      {!user ? <Notice text="Sign in karke projects banao." tone="warn" /> : null}

      {user ? (
        <Card style={{ gap: 10 }}>
          <Field label="New project" value={name} onChangeText={setName} placeholder="Website, Physics notes…" />
          <Btn label="Create project" icon="create-new-folder" onPress={create} />
        </Card>
      ) : null}

      <SectionTitle>Your projects</SectionTitle>
      {projects.length === 0 ? (
        <Empty icon="folder-off" text="Abhi koi project nahi." />
      ) : (
        projects.map((p) => (
          <Card key={p.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: theme.text, fontWeight: font.bold, fontSize: 14 }}>{p.name}</Text>
              <Badge text={`${p.chats} chats`} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label="Open" variant="ghost" onPress={() => void open(p.id)} style={{ flex: 1 }} />
              <Btn label="New chat" onPress={() => router.push(`/?project=${p.id}` as never)} style={{ flex: 1 }} />
            </View>
            {openId === p.id ? (
              chats.length === 0 ? (
                <Text style={{ color: theme.text3, fontSize: 11 }}>Is project me abhi chat nahi.</Text>
              ) : (
                chats.map((c) => (
                  <Btn key={c.id} label={c.title} variant="ghost" onPress={() => router.push(`/?c=${c.id}` as never)} />
                ))
              )
            ) : null}
          </Card>
        ))
      )}
    </ScrollView>
  );
}
