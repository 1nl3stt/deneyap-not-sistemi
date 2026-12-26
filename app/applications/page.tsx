"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Application = {
  id: string;
  full_name: string;
  student_code: string;
  created_at: string;
};

export default function ApplicationsPage() {
  const [password, setPassword] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [requests, setRequests] = useState<Application[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin", { cache: "no-store" });
      const payload = await response.json();
      if (response.status === 401) { setLoggedIn(false); return; }
      if (!response.ok) throw new Error(payload.error || "Başvurular yüklenemedi.");
      setRequests(Array.isArray(payload.requests) ? payload.requests : []);
      setLoggedIn(true);
    } catch (err) {
      setLoggedIn(false);
      setError(err instanceof Error ? err.message : "Bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Giriş başarısız.");
      setPassword("");
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giriş başarısız.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/admin", { method: "DELETE" });
    setLoggedIn(false);
    setRequests([]);
  }

  return (
    <main className="login-page">
      <section className="login-card applications-card">
        <div className="brand">
          <div className="brand-mark">N</div>
          <div><div className="brand-name">NotKanadı</div><div className="brand-sub">Yönetici paneli</div></div>
        </div>

        {!loggedIn ? <>
          <div className="welcome-kicker">YÖNETİCİ ERİŞİMİ</div>
          <h1>Başvurular</h1>
          <p>Öğrenci hesap taleplerini görüntülemek için yönetici şifresini gir.</p>
          <form onSubmit={login}>
            <label className="field-label" htmlFor="admin-password">Yönetici şifresi</label>
            <input id="admin-password" className="field" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
            {error && <div className="error-message" role="alert">{error}</div>}
            <button className="primary-button" type="submit" disabled={busy}>{busy ? "Kontrol ediliyor..." : "Giriş yap"}</button>
          </form>
        </> : <>
          <div className="applications-heading">
            <div><div className="welcome-kicker">YÖNETİCİ PANELİ</div><h1>Hesap başvuruları</h1><p>{requests.length} başvuru kayıtlı</p></div>
            <button className="secondary-button" type="button" onClick={logout}>Çıkış</button>
          </div>
          {error && <div className="error-message" role="alert">{error}</div>}
          {loading ? <div className="loading">Başvurular yükleniyor...</div> : requests.length === 0 ? <div className="empty-state"><strong>Henüz başvuru yok.</strong><p>Yeni hesap talepleri burada görünecek.</p></div> : <div className="applications-list">
            {requests.map((item) => <article className="application-item" key={item.id}>
              <div><strong>{item.full_name}</strong><span>Öğrenci kodu: {item.student_code}</span><small>{new Date(item.created_at).toLocaleString("tr-TR")}</small></div>
              <button className="secondary-button" type="button" onClick={() => void navigator.clipboard.writeText(item.student_code)}>Kodu kopyala</button>
            </article>)}
          </div>}
          <button className="secondary-button refresh-button" type="button" onClick={() => void loadRequests()} disabled={loading}>↻ Yenile</button>
        </>}
        <Link className="applications-home-link" href="/">← NotKanadı ana sayfası</Link>
      </section>
    </main>
  );
}
