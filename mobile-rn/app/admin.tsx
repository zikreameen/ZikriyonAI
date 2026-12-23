import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Btn, Card, Empty, Notice, SectionTitle } from '../src/components/ui';
import { useApp } from '../src/store';
import { adminApi, type AdminOrder } from '../src/api';
import { font } from '../src/theme';

export default function Admin() {
  const { theme, user } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [status, setStatus] = useState('submitted');
  const [totals, setTotals] = useState<Record<string, number>>({});
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user || user.role !== 'ADMIN') return;
    try {
      const [o, s] = await Promise.all([adminApi.orders(status), adminApi.stats()]);
      setOrders(o.orders);
      setTotals(s.totals);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load');
    }
  }, [status, user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(o: AdminOrder, action: 'approve' | 'reject') {
    try {
      await adminApi.act(o.id, action);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed');
    }
  }

  if (!user || user.role !== 'ADMIN') {
    return (
      <View style={{ flex: 1, backgroundColor: theme.grad1, padding: 20, paddingTop: insets.top + 20, gap: 12 }}>
        <Text style={{ color: theme.text, fontSize: 20, fontWeight: font.black }}>Owner panel</Text>
        <Notice text="ADMIN role wale account se sign in karo." tone="warn" />
        <Btn label="Back" variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.grad1 }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn label="" variant="ghost" icon="arrow-back" onPress={() => router.back()} style={{ paddingHorizontal: 12 }} />
        <Text style={{ color: theme.text, fontSize: 20, fontWeight: font.black }}>Owner panel</Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Card style={{ flex: 1 }}>
          <Text style={{ color: theme.text3, fontSize: 10, fontWeight: font.bold }}>USERS</Text>
          <Text style={{ color: theme.text, fontSize: 20, fontWeight: font.black }}>{totals.users ?? 0}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={{ color: theme.text3, fontSize: 10, fontWeight: font.bold }}>UPI COLLECTED</Text>
          <Text style={{ color: theme.text, fontSize: 20, fontWeight: font.black }}>₹{totals.revenueInr ?? 0}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={{ color: theme.text3, fontSize: 10, fontWeight: font.bold }}>AWAITING</Text>
          <Text style={{ color: theme.text, fontSize: 20, fontWeight: font.black }}>{totals.submittedOrders ?? 0}</Text>
        </Card>
      </View>

      {error ? <Notice text={error} tone="err" /> : null}

      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {['submitted', 'pending', 'paid', 'rejected'].map((s) => (
          <Btn key={s} label={s} variant={status === s ? 'primary' : 'ghost'} onPress={() => setStatus(s)} style={{ paddingVertical: 8, paddingHorizontal: 12 }} />
        ))}
      </View>

      <SectionTitle>Orders</SectionTitle>
      {orders.length === 0 ? (
        <Empty icon="inbox" text="Is bucket me kuch nahi." />
      ) : (
        orders.map((o) => (
          <Card key={o.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: theme.text, fontWeight: font.bold, fontSize: 13 }}>{o.orderId}</Text>
              <Badge text={o.status} tone={o.status === 'paid' ? 'ok' : o.status === 'rejected' ? 'err' : 'warn'} />
            </View>
            <Text style={{ color: theme.text3, fontSize: 11 }}>
              {o.buyer} · {o.name} · ₹{o.amountInr} · {o.credits.toLocaleString('en-IN')} credits
              {o.utr ? ` · UTR ${o.utr}` : ''}
            </Text>
            {o.status === 'submitted' || o.status === 'pending' ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Btn label="Approve" onPress={() => void act(o, 'approve')} style={{ flex: 1 }} />
                <Btn label="Reject" variant="danger" onPress={() => void act(o, 'reject')} style={{ flex: 1 }} />
              </View>
            ) : null}
          </Card>
        ))
      )}
    </ScrollView>
  );
}
