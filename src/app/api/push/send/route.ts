import { NextResponse } from 'next/server';
import webpush from 'web-push';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { createClient as createServerSupabase } from '@/lib/supabase/server';

type PushTarget = 'all' | 'pengurus' | 'user';

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
    const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:admin@wargakita.app';

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'SUPABASE_SERVICE_ROLE_KEY belum diatur di Vercel.' },
        { status: 500 }
      );
    }

    if (!vapidPublicKey || !vapidPrivateKey) {
      return NextResponse.json(
        { error: 'Kunci VAPID belum diatur di Environment Variables Vercel.' },
        { status: 500 }
      );
    }

    const serverClient = createServerSupabase();
    const {
      data: { user: caller },
      error: authErr
    } = await serverClient.auth.getUser();

    if (authErr || !caller) {
      return NextResponse.json({ error: 'Sesi login tidak valid.' }, { status: 401 });
    }

    const body = await request.json();
    const title = String(body?.title || 'Warga Kita').trim();
    const message = String(body?.body || '').trim();
    const target: PushTarget = ['all', 'pengurus', 'user'].includes(body?.target)
      ? body.target
      : 'pengurus';
    const recipientId = body?.recipientId ? String(body.recipientId).trim() : null;
    const url = String(body?.url || '/').trim();
    const tag = String(body?.tag || `wk-${target}`).trim();
    const urgent = Boolean(body?.urgent);

    if (!message) {
      return NextResponse.json({ error: 'Isi notifikasi kosong.' }, { status: 400 });
    }

    const adminClient = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    const { data: callerProfile } = await adminClient
      .from('profiles')
      .select('id, role, account_status')
      .eq('id', caller.id)
      .single();

    const isPrivileged =
      callerProfile && ['pengurus', 'administrator'].includes(callerProfile.role);

    let targetUserIds: string[] = [];

    if (target === 'user') {
      if (!recipientId) {
        return NextResponse.json({ error: 'recipientId wajib diisi.' }, { status: 400 });
      }
      if (!isPrivileged && recipientId !== caller.id) {
        return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
      }
      targetUserIds = [recipientId];
    } else if (target === 'pengurus') {
      const { data: admins } = await adminClient
        .from('profiles')
        .select('id')
        .in('role', ['pengurus', 'administrator'])
        .eq('account_status', 'approved');
      targetUserIds = (admins || []).map((a) => a.id).filter((id) => id !== caller.id);
    } else {
      // target === 'all' (pengumuman, agenda, perubahan iuran, SOS)
      const { data: residents } = await adminClient
        .from('profiles')
        .select('id')
        .eq('account_status', 'approved');
      targetUserIds = (residents || []).map((r) => r.id).filter((id) => id !== caller.id);
    }

    if (targetUserIds.length === 0) {
      return NextResponse.json({ ok: true, sent: 0, failed: 0, cleaned: 0 });
    }

    const { data: subs, error: subsErr } = await adminClient
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .in('user_id', targetUserIds);

    if (subsErr) {
      return NextResponse.json({ error: subsErr.message }, { status: 500 });
    }

    if (!subs || subs.length === 0) {
      return NextResponse.json({ ok: true, sent: 0, failed: 0, cleaned: 0 });
    }

    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

    const payload = JSON.stringify({
      title,
      body: message,
      url,
      tag,
      urgent
    });

    let sent = 0;
    let failed = 0;
    const staleIds: string[] = [];

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth
              }
            },
            payload,
            {
              TTL: urgent ? 3600 : 86400,
              urgency: urgent ? 'high' : 'normal'
            }
          );
          sent++;
        } catch (err: unknown) {
          failed++;
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          }
        }
      })
    );

    if (staleIds.length > 0) {
      await adminClient.from('push_subscriptions').delete().in('id', staleIds);
    }

    return NextResponse.json({ ok: true, sent, failed, cleaned: staleIds.length });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal mengirim push notification.' },
      { status: 500 }
    );
  }
}
