import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { createClient as createServerSupabase } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const userId = String(body?.userId || '').trim();
    const newPassword = String(body?.newPassword || '');

    if (!userId || newPassword.length < 6) {
      return NextResponse.json(
        { error: 'ID warga tidak valid atau password baru kurang dari 6 karakter.' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'SUPABASE_SERVICE_ROLE_KEY belum diatur di Environment Variables Vercel.' },
        { status: 500 }
      );
    }

    // 1. Verifikasi sesi & role pemanggil (hanya pengurus atau administrator)
    const serverClient = createServerSupabase();
    const {
      data: { user: caller },
      error: authErr
    } = await serverClient.auth.getUser();

    if (authErr || !caller) {
      return NextResponse.json({ error: 'Sesi login tidak valid.' }, { status: 401 });
    }

    const { data: callerProfile } = await serverClient
      .from('profiles')
      .select('id, role, full_name')
      .eq('id', caller.id)
      .single();

    if (!callerProfile || !['pengurus', 'administrator'].includes(callerProfile.role)) {
      return NextResponse.json(
        { error: 'Hanya Pengurus atau Administrator yang berhak mereset password warga.' },
        { status: 403 }
      );
    }

    // 2. Gunakan Admin Client khusus di server
    const adminClient = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    const { data: targetProfile } = await adminClient
      .from('profiles')
      .select('id, role, full_name, house_number')
      .eq('id', userId)
      .single();

    if (!targetProfile) {
      return NextResponse.json({ error: 'Akun warga tidak ditemukan.' }, { status: 404 });
    }

    // Pengurus biasa tidak boleh mereset password administrator
    if (callerProfile.role === 'pengurus' && targetProfile.role === 'administrator') {
      return NextResponse.json(
        { error: 'Pengurus tidak dapat mereset password akun Administrator.' },
        { status: 403 }
      );
    }

    // 3. Reset password di auth.users
    const { error: updateErr } = await adminClient.auth.admin.updateUserById(userId, {
      password: newPassword
    });

    if (updateErr) {
      return NextResponse.json(
        { error: updateErr.message || 'Gagal mereset password di Supabase.' },
        { status: 500 }
      );
    }

    // 4. Catat notifikasi keamanan ke akun warga tersebut
    await adminClient.from('notifications').insert({
      recipient_id: userId,
      title: 'Password Akun Direset',
      message: `Password akun Anda baru saja direset oleh ${callerProfile.full_name}. Segera ganti password di menu Profil Saya setelah login.`,
      notif_type: 'warning',
      target_tab: 'beranda'
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Terjadi kesalahan pada server.' },
      { status: 500 }
    );
  }
}
