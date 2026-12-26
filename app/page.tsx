"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";

type Student = { id: string; sinif: string; ad_soyad: string };
type Question = { soru: string; secenekler: string[]; dogru_cevap: string; cozum: string };
type Term = { terim: string; aciklama: string };
type Note = {
  id: string; ders: string; konu: string; baslik: string; ozet: string;
  ana_noktalar: string[]; terimler: Term[]; yapilacaklar: string[];
  sorular: Question[]; olusturulma_tarihi: string;
};


function Brand() {
  return (
    <div className="brand">
      <div className="brand-mark">N</div>
      <div><div className="brand-name">NotKanadı</div><div className="brand-sub">Bilginin uçuş noktası</div></div>
    </div>
  );
}

export default function Home() {
  const [student, setStudent] = useState<Student | null>(null);
  const [sinif, setSinif] = useState("");
  const [ogrenciKodu, setOgrenciKodu] = useState("");
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [selectedLesson, setSelectedLesson] = useState("Tümü");
  const [selectedTopic, setSelectedTopic] = useState("Tümü");
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [openSolutions, setOpenSolutions] = useState<Record<number, boolean>>({});

  const loadNotes = useCallback(async () => {
    setLoadingNotes(true);
    setLoadError("");
    try {
      const response = await fetch("/api/notes", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Notlar yüklenemedi.");
      setNotes(Array.isArray(payload.notes) ? payload.notes : []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Notlar yüklenemedi.");
    } finally {
      setLoadingNotes(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/login", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null;
        const payload = await response.json();
        return payload.student as Student;
      })
      .then((value) => { if (active && value) setStudent(value); })
      .catch(() => { /* Oturum yoksa giriş ekranında kal. */ });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (student) void loadNotes();
  }, [student, loadNotes]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setLoginError("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sinif, ogrenciKodu }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Giriş yapılamadı.");
      const value = payload.student as Student;
      setStudent(value);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Bir hata oluştu.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try {
      await fetch("/api/login", { method: "DELETE" });
    } finally {
      setStudent(null);
      setSelectedNote(null);
      setNotes([]);
    }
  }

  const lessons = useMemo(() => ["Tümü", ...Array.from(new Set(notes.map((n) => n.ders)))], [notes]);
  const lessonNotes = useMemo(
    () => selectedLesson === "Tümü" ? notes : notes.filter((n) => n.ders === selectedLesson),
    [notes, selectedLesson],
  );
  const topics = useMemo(
    () => ["Tümü", ...Array.from(new Set(lessonNotes.map((n) => n.konu)))],
    [lessonNotes],
  );
  const visibleNotes = useMemo(
    () => selectedTopic === "Tümü" ? lessonNotes : lessonNotes.filter((n) => n.konu === selectedTopic),
    [lessonNotes, selectedTopic],
  );

  if (!student) {
    return (
      <main className="login-page">
        <form className="login-card" onSubmit={login}>
          <Brand />
          <h1>Tekrar hoş geldin.</h1>
          <p>Ders notlarına ulaşmak için sınıfını ve öğrenci kodunu gir.</p>
          <label className="field-label" htmlFor="sinif">Sınıf</label>
          <input id="sinif" className="field" value={sinif} onChange={(e) => setSinif(e.target.value)} placeholder="Örn. 9-A" autoComplete="off" required />
          <label className="field-label" htmlFor="ogrenci-kodu">Öğrenci kodu</label>
          <input id="ogrenci-kodu" className="field" value={ogrenciKodu} onChange={(e) => setOgrenciKodu(e.target.value)} placeholder="Öğrenci kodun" autoComplete="off" required />
          {loginError && <div className="error-message" role="alert">{loginError}</div>}
          <button className="primary-button" type="submit" disabled={busy}>{busy ? "Kontrol ediliyor..." : "Giriş yap"}</button>
        </form>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <div className="sidebar-top"><Brand /></div>
          <div className="side-label">KÜTÜPHANE</div>
          <nav aria-label="Dersler">
            {lessons.map((lesson) => (
              <button key={lesson} className={`nav-item ${selectedLesson === lesson ? "active" : ""}`} onClick={() => {
                setSelectedLesson(lesson); setSelectedTopic("Tümü"); setSelectedNote(null);
              }}>
                <span className="nav-dot" />{lesson === "Tümü" ? "Tüm dersler" : lesson}
              </button>
            ))}
          </nav>
        </div>
        <div className="profile">
          <div><div className="profile-name">{student.ad_soyad}</div><div className="profile-meta">{student.sinif}</div></div>
          <button className="logout" onClick={logout}>Çıkış yap</button>
        </div>
      </aside>

      <main className="main-content">
        {!selectedNote ? (
          <>
            <div className="topline">
              <div>
                <div className="eyebrow">ÖĞRENME ALANIN</div>
                <h1 className="page-title">Ders notların</h1>
                <div className="page-subtitle">Konuları keşfet, önemli noktaları tekrar et, öğrendiklerini pekiştir.</div>
              </div>
              <div className="count-pill">{notes.length} not</div>
            </div>

            <div className="side-label" style={{ padding: 0, margin: "0 0 10px" }}>KONULAR</div>
            <div className="filter-row">
              {topics.map((topic) => (
                <button key={topic} className={`filter-chip ${selectedTopic === topic ? "selected" : ""}`} onClick={() => setSelectedTopic(topic)}>{topic}</button>
              ))}
            </div>

            {loadingNotes ? <div className="loading">Notlar yükleniyor...</div> :
              loadError ? <div className="error-message">{loadError} <button className="solution-button" onClick={() => void loadNotes()}>Tekrar dene</button></div> :
              visibleNotes.length === 0 ? (
                <div className="empty-state">
                  <div style={{ fontSize: 28, marginBottom: 12 }}>✦</div>
                  <strong>Burada henüz not yok.</strong>
                  <p style={{ margin: "8px 0 0" }}>Yeni notlar sisteme eklendiğinde bu alanda görünecek.</p>
                </div>
              ) : (
                <div className="notes-grid">
                  {visibleNotes.map((note) => (
                    <button className="note-card" key={note.id} onClick={() => { setSelectedNote(note); setOpenSolutions({}); }}>
                      <div className="note-tag">{note.ders.toLocaleUpperCase("tr-TR")} · {note.konu}</div>
                      <h2>{note.baslik}</h2>
                      <p>{note.ozet}</p>
                      <div className="note-date">{new Date(note.olusturulma_tarihi).toLocaleDateString("tr-TR")}</div>
                    </button>
                  ))}
                </div>
              )
            }
          </>
        ) : (
          <div className="detail-wrap">
            <button className="back-button" onClick={() => setSelectedNote(null)}>← Notlara dön</button>
            <article className="detail-panel">
              <div className="note-tag">{selectedNote.ders} / {selectedNote.konu}</div>
              <h1>{selectedNote.baslik}</h1>
              <p className="detail-summary">{selectedNote.ozet}</p>

              {selectedNote.ana_noktalar?.length > 0 && <section className="detail-section">
                <h3>Önemli noktalar</h3>
                <ul className="detail-list">{selectedNote.ana_noktalar.map((point, i) => <li key={i}>{point}</li>)}</ul>
              </section>}

              {selectedNote.terimler?.length > 0 && <section className="detail-section">
                <h3>Temel terimler</h3>
                <div className="term-grid">{selectedNote.terimler.map((term, i) => <div className="term-card" key={i}><strong>{term.terim}</strong><span>{term.aciklama}</span></div>)}</div>
              </section>}

              {selectedNote.yapilacaklar?.length > 0 && <section className="detail-section">
                <h3>Çalışma listesi</h3>
                <ul className="detail-list">{selectedNote.yapilacaklar.map((task, i) => <li key={i}>{task}</li>)}</ul>
              </section>}

              {selectedNote.sorular?.length > 0 && <section className="detail-section">
                <h3>Kendini dene</h3>
                {selectedNote.sorular.map((question, i) => (
                  <div className="question-card" key={i}>
                    <div className="question-title">{i + 1}. {question.soru}</div>
                    <div className="option-list">{question.secenekler.map((option, j) => <div className="option" key={j}>{option}</div>)}</div>
                    <button className="solution-button" onClick={() => setOpenSolutions((old) => ({ ...old, [i]: !old[i] }))}>
                      {openSolutions[i] ? "Çözümü gizle ↑" : "Çözümü göster ↓"}
                    </button>
                    {openSolutions[i] && <div className="solution"><strong>{question.dogru_cevap}</strong><br />{question.cozum}</div>}
                  </div>
                ))}
              </section>}
            </article>
          </div>
        )}
      </main>
    </div>
  );
}
