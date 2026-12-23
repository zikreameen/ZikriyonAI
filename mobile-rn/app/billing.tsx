import React, { useCallback, useEffect, useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { Badge, Btn, Card, Empty, Field, Notice, SectionTitle } from '../src/components/ui';
import { useApp } from '../src/store';
import { billingApi, type Plan } from '../src/api';
import { font } from '../src/theme';

type Overview = Awaited<ReturnType<typeof billingApi.overview>>;

export default function Billing() {
  const { theme, user } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Overview | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [group, setGroup] = useState('recharge');
  const [pay, setPay] = useState<{ orderId: string; amountInr: number; qr: string; upiLink: string } | null>(null);
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [o, c] = await Promise.all([billingApi.overview(), billingApi.catalog()]);
      setData(o);
      setPlans(c.plans);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load wallet');
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function buy(p: Plan) {
    setBusy(true);
    setError('');
    try {
      const d = await billingApi.order(p.id);
      setPay({ orderId: d.order.orderId, amountInr: d.order.amountInr, qr: d.payment.qr, upiLink: d.payment.upiLink });
      setUtr('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Order failed');
    } finally {
      setBusy(false);
    }
  }

  async function submitUtr() {
    if (!pay || utr.length !== 12) return;
    setBusy(true);
    try {
      const d = await billingApi.submitUtr(pay.orderId, utr);
      setNotice(d.message);
      setPay(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'UTR submit failed');
    } finally {
      setBusy(false);
    }
  }

  const shown = plans.filter((p) => p.group === group).slice(0, 12);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.grad1 }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn label="" variant="ghost" icon="arrow-back" onPress={() => router.back()} style={{ paddingHorizontal: 12 }} />
        <Text style={{ color: theme.text, fontSize: 20, fontWeight: font.black }}>Wallet &amp; Billing</Text>
      </View>

      <Card style={{ backgroundColor: theme.primary, borderColor: 'transparent' }}>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: font.bold, letterSpacing: 1 }}>ZIK CREDIT BALANCE</Text>
        <Text style={{ color: '#fff', fontSize: 32, fontWeight: font.black, letterSpacing: -1 }}>
          {(data?.balance ?? 0).toLocaleString('en-IN')}
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11 }}>1 credit = ₹0.01 · UPI to {data?.upiId ?? 'zikreameen@okhdfcbank'}</Text>
      </Card>

      {error ? <Notice text={error} tone="err" /> : null}
      {notice ? <Notice text={notice} tone="ok" /> : null}
      {!user ? <Notice text="Sign in karke wallet dekho." tone="warn" /> : null}

      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {['recharge', 'sub', 'pack', 'pass', 'student'].map((g) => (
          <Btn key={g} label={g} variant={group === g ? 'primary' : 'ghost'} onPress={() => setGroup(g)} style={{ paddingVertical: 8, paddingHorizontal: 12 }} />
        ))}
      </View>

      {shown.map((p) => (
        <Card key={p.id} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: theme.text, fontWeight: font.bold, fontSize: 14 }}>{p.name}</Text>
            <Text style={{ color: theme.primary, fontWeight: font.black, fontSize: 16 }}>
              {p.price === null ? 'Custom' : `₹${p.price}`}
            </Text>
          </View>
          <Text style={{ color: theme.text3, fontSize: 11 }}>
            {p.credits > 0 ? `${p.credits.toLocaleString('en-IN')} credits` : 'No credit grant'}
            {p.validityDays ? ` · ${p.validityDays} days` : ''}
          </Text>
          {p.price && p.credits > 0 ? <Btn label="Pay with UPI" icon="qr-code" onPress={() => void buy(p)} loading={busy} /> : null}
        </Card>
      ))}

      {pay ? (
        <Card style={{ gap: 8 }}>
          <Text style={{ color: theme.text, fontWeight: font.black, fontSize: 15 }}>Pay ₹{pay.amountInr} · {pay.orderId}</Text>
          {pay.qr ? <Image source={{ uri: pay.qr }} style={{ width: 180, height: 180, alignSelf: 'center', borderRadius: 12 }} /> : null}
          <Btn label="Open UPI app" icon="open-in-new" onPress={() => void Linking.openURL(pay.upiLink)} />
          <Field label="12-digit UTR" value={utr} onChangeText={(v) => setUtr(v.replace(/\D/g, '').slice(0, 12))} keyboard="numeric" placeholder="123456789012" />
          <Btn label="Submit UTR" onPress={submitUtr} loading={busy} disabled={utr.length !== 12} />
          <Btn label="Cancel" variant="ghost" onPress={() => setPay(null)} />
        </Card>
      ) : null}

      <SectionTitle>Your orders</SectionTitle>
      {!data?.orders.length ? (
        <Empty icon="receipt-long" text="Koi order nahi." />
      ) : (
        data.orders.map((o) => (
          <Card key={o.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontSize: 13, fontWeight: font.bold }}>{o.name}</Text>
              <Text style={{ color: theme.text3, fontSize: 10 }}>{o.orderId} · ₹{o.amountInr}</Text>
            </View>
            <Badge text={o.status} tone={o.status === 'paid' ? 'ok' : o.status === 'rejected' ? 'err' : 'warn'} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}
