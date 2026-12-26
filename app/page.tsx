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
  return <div className="brand"><div className="brand-mark">N</div><div><div className="brand-name">NotKanadı</div><div className="brand-sub">Öğrenmek şimdi daha kolay</div></div></div>;
}

function correctIndex(question: Question): number {
  const answer = String(question.dogru_cevap ?? "").trim();
  const letter = answer.match(/^([A-E])(?:[).:\s]|$)/i);
  if (letter) return letter[1].toUpperCase().charCodeAt(0) - 65;
  const exact = question.secenekler.findIndex((option) => option.trim() === answer);
  if (exact >= 0) return exact;
  const numeric = Number(answer);
  if (Number.isInteger(numeric) && numeric >= 0 && numeric < question.secenekler.length) return numeric;
  return -1;
}

export default function Home() {
  const [student, setStudent] = useState<Student | null>(null);
  const [sinif, setSinif] = useState("");
  const [ogrenciKodu, setOgrenciKodu] = useState("");
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [fullName, setFullName] = useState("");
  const [registerCode, setRegisterCode] = useState("");
  const [registerBusy, setRegisterBusy] = useState(false);
  const [registerMessage, setRegisterMessage] = useState("");
  const [registerError, setRegisterError] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [selectedLesson, setSelectedLesson] = useState("Tümü");
  const [selectedTopic, setSelectedTopic] = useState("Tümü");
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [testMode, setTestMode] = useState(false);
  const [testIndex, setTestIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [testFinished, setTestFinished] = useState(false);

  const loadNotes = useCallback(async () => {
    setLoadingNotes(true); setLoadError("");
    try {
      const response = await fetch("/api/notes", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Notlar yüklenemedi.");
      setNotes(Array.isArray(payload.notes) ? payload.notes : []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Notlar yüklenemedi.");
    } finally { setLoadingNotes(false); }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/login", { cache: "no-store" }).then(async (r) => r.ok ? (await r.json()).student as Student : null)
      .then((value) => { if (active && value) setStudent(value); }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => { if (student) void loadNotes(); }, [student, loadNotes]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setLoginError("");
    try {
      const response = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sinif, ogrenciKodu }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Giriş yapılamadı.");
      setStudent(payload.student as Student);
    } catch (error) { setLoginError(error instanceof Error ? error.message : "Bir hata oluştu."); }
    finally { setBusy(false); }
  }

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setRegisterBusy(true); setRegisterError(""); setRegisterMessage("");
    try {
      const response = await fetch("/api/account-request", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, studentCode: registerCode }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Bilgiler gönderilemedi.");
      setRegisterMessage(payload.emailSent
        ? "Gerekli Bilgiler yöneticiye gönderildi. Lütfen sabırlı olun ve arada giriş yapmayı deneyin"
        : "Bilgilerin kaydedildi. E-posta bildirimi henüz etkin değil; yöneticiye e-posta gönderilemedi. Lütfen daha sonra tekrar kontrol et.");
      setFullName(""); setRegisterCode("");
    } catch (error) { setRegisterError(error instanceof Error ? error.message : "Bir hata oluştu."); }
    finally { setRegisterBusy(false); }
  }

  async function logout() {
    try { await fetch("/api/login", { method: "DELETE" }); }
    finally { setStudent(null); setSelectedNote(null); setNotes([]); setTestMode(false); }
  }

  const lessons = useMemo(() => ["Tümü", ...Array.from(new Set(notes.map((n) => n.ders)))], [notes]);
  const lessonNotes = useMemo(() => selectedLesson === "Tümü" ? notes : notes.filter((n) => n.ders === selectedLesson), [notes, selectedLesson]);
  const topics = useMemo(() => ["Tümü", ...Array.from(new Set(lessonNotes.map((n) => n.konu)))], [lessonNotes]);
  const visibleNotes = useMemo(() => selectedTopic === "Tümü" ? lessonNotes : lessonNotes.filter((n) => n.konu === selectedTopic), [lessonNotes, selectedTopic]);
  const questions = selectedNote?.sorular ?? [];
  const score = questions.reduce((sum, q, i) => sum + (answers[i] !== undefined && answers[i] === correctIndex(q) ? 1 : 0), 0);

  function openNote(note: Note) {
    setSelectedNote(note); setTestMode(false); setTestIndex(0); setAnswers({}); setTestFinished(false);
  }

  if (!student) {
    return <main className="login-page"><section className="login-card">
      <Brand />
      {showRegister ? <>
        <button className="text-back" type="button" onClick={() => { setShowRegister(false); setRegisterMessage(""); setRegisterError(""); }}>← Giriş ekranına dön</button>
        <h1>Hesap talebi</h1><p>Bilgilerini gönder. Yönetici kaydını kontrol edip hesabını manuel olarak oluşturacak.</p>
        {registerMessage ? <div className="success-message" role="status">{registerMessage}</div> : <form onSubmit={register}>
          <label className="field-label" htmlFor="full-name">Ad soyad</label>
          <input id="full-name" className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Adın ve soyadın" autoComplete="name" maxLength={100} required />
          <label className="field-label" htmlFor="register-code">Öğrenci kodu</label>
          <input id="register-code" className="field" value={registerCode} onChange={(e) => setRegisterCode(e.target.value)} placeholder="Öğrenci kodun" autoComplete="off" maxLength={128} required />
          {registerError && <div className="error-message" role="alert">{registerError}</div>}
          <button className="primary-button" type="submit" disabled={registerBusy}>{registerBusy ? "Gönderiliyor..." : "Bilgileri gönder"}</button>
        </form>}
      </> : <>
        <div className="welcome-kicker">DERSLERİN HAZIR</div><h1>Tekrar hoş geldin.</h1><p>Ders notlarına ve testlerine ulaşmak için sınıfını ve öğrenci kodunu gir.</p>
        <form onSubmit={login}>
          <label className="field-label" htmlFor="sinif">Sınıf</label>
          <input id="sinif" className="field" value={sinif} onChange={(e) => setSinif(e.target.value)} placeholder="Örn. 9-A" autoComplete="off" required />
          <label className="field-label" htmlFor="ogrenci-kodu">Öğrenci kodu</label>
          <input id="ogrenci-kodu" className="field" value={ogrenciKodu} onChange={(e) => setOgrenciKodu(e.target.value)} placeholder="Öğrenci kodun" autoComplete="off" required />
          {loginError && <div className="error-message" role="alert">{loginError}</div>}
          <button className="primary-button" type="submit" disabled={busy}>{busy ? "Kontrol ediliyor..." : "Giriş yap"}</button>
        </form>
        <div className="register-line">Henüz hesabın yok mu? <button type="button" onClick={() => setShowRegister(true)}>Hesap oluştur</button></div>
      </>}
    </section></main>;
  }

  return <div className="app-shell">
    <aside className="sidebar"><div>
      <div className="sidebar-top"><Brand /></div>
      <div className="side-label">DERS KATEGORİLERİ</div>
      <nav aria-label="Ders kategorileri">{lessons.map((lesson) => <button key={lesson} className={`nav-item ${selectedLesson === lesson ? "active" : ""}`} onClick={() => { setSelectedLesson(lesson); setSelectedTopic("Tümü"); setSelectedNote(null); }}>
        <span className="nav-dot" />{lesson === "Tümü" ? "Tüm dersler" : lesson}
      </button>)}</nav>
      <div className="sidebar-tip"><strong>Minik hedef</strong><span>Her gün biraz tekrar, büyük fark yaratır.</span></div>
    </div><div className="profile"><div><div className="profile-name">{student.ad_soyad}</div><div className="profile-meta">{student.sinif}</div></div><button className="logout" onClick={logout}>Çıkış yap</button></div></aside>

    <main className="main-content">
      {!selectedNote ? <>
        <div className="topline"><div><div className="eyebrow">ÖĞRENME ALANIN</div><h1 className="page-title">Bugün ne öğreniyoruz?</h1><div className="page-subtitle">Notlarını keşfet, test çöz ve ilerlemeni gör.</div></div><div className="count-pill">{notes.length} ders notu</div></div>
        <section className="welcome-strip"><div><span className="strip-kicker">KÜÇÜK ADIMLAR, GÜZEL SONUÇLAR</span><h2>Hazırsan başlayalım.</h2><p>Bir konu seç, notlarını oku ve öğrendiklerini sorularla pekiştir.</p></div><div className="strip-illustration" aria-hidden="true">✎</div></section>
        <div className="section-heading"><div><h2>Ders kategorileri</h2><p>Çalışmak istediğin dersi seç.</p></div></div>
        <div className="category-row">{lessons.map((lesson, i) => <button key={lesson} className={`category-card ${selectedLesson === lesson ? "chosen" : ""}`} onClick={() => { setSelectedLesson(lesson); setSelectedTopic("Tümü"); }}>
          <span className="category-icon">{lesson === "Tümü" ? "▦" : ["Matematik","Fen Bilimleri","Fizik","Kimya","Biyoloji","Türkçe","Tarih","İngilizce"].includes(lesson) ? "✎" : "▤"}</span><strong>{lesson === "Tümü" ? "Tüm dersler" : lesson}</strong><small>{lesson === "Tümü" ? notes.length + " not" : notes.filter(n => n.ders === lesson).length + " not"}</small>
        </button>)}</div>
        <div className="section-heading topic-heading"><div><h2>Konular ve notlar</h2><p>Bir nota dokunarak ayrıntıları aç.</p></div></div>
        <div className="filter-row">{topics.map((topic) => <button key={topic} className={`filter-chip ${selectedTopic === topic ? "selected" : ""}`} onClick={() => setSelectedTopic(topic)}>{topic === "Tümü" ? "Tüm konular" : topic}</button>)}</div>
        {loadingNotes ? <div className="loading">Notlar yükleniyor...</div> : loadError ? <div className="error-message">{loadError} <button className="solution-button" onClick={() => void loadNotes()}>Tekrar dene</button></div> : visibleNotes.length === 0 ? <div className="empty-state"><div className="empty-icon">▤</div><strong>Burada henüz not yok.</strong><p>Yeni notlar eklendiğinde bu alanda görünecek.</p></div> : <div className="notes-grid">{visibleNotes.map((note) => <button className="note-card" key={note.id} onClick={() => openNote(note)}>
          <div className="note-tag">{note.ders} <span>·</span> {note.konu}</div><h2>{note.baslik}</h2><p>{note.ozet}</p><div className="note-footer"><span>{note.sorular?.length ?? 0} soru</span><span>{new Date(note.olusturulma_tarihi).toLocaleDateString("tr-TR")}</span></div>
        </button>)}</div>}
      </> : <div className="detail-wrap">
        <button className="back-button" onClick={() => { setSelectedNote(null); setTestMode(false); }}>← Derslere dön</button>
        <article className="detail-panel">
          <div className="note-tag">{selectedNote.ders} <span>·</span> {selectedNote.konu}</div><h1>{selectedNote.baslik}</h1><p className="detail-summary">{selectedNote.ozet}</p>
          {!testMode && <>
            {selectedNote.ana_noktalar?.length > 0 && <section className="detail-section"><h3>Önemli noktalar</h3><ul className="detail-list">{selectedNote.ana_noktalar.map((point,i)=><li key={i}>{point}</li>)}</ul></section>}
            {selectedNote.terimler?.length > 0 && <section className="detail-section"><h3>Temel terimler</h3><div className="term-grid">{selectedNote.terimler.map((term,i)=><div className="term-card" key={i}><strong>{term.terim}</strong><span>{term.aciklama}</span></div>)}</div></section>}
            {selectedNote.yapilacaklar?.length > 0 && <section className="detail-section"><h3>Çalışma listesi</h3><ul className="detail-list">{selectedNote.yapilacaklar.map((task,i)=><li key={i}>{task}</li>)}</ul></section>}
            {questions.length > 0 && <div className="test-start"><div><strong>Hazır mısın?</strong><span>{questions.length} soruluk mini test ile kendini dene.</span></div><button className="primary-button compact" onClick={() => { setTestMode(true); setTestIndex(0); setAnswers({}); setTestFinished(false); }}>Testi başlat</button></div>}
          </>}
          {testMode && !testFinished && questions.length > 0 && <section className="quiz">
            <div className="quiz-top"><span>SORU {testIndex + 1} / {questions.length}</span><span>{Object.keys(answers).length} cevaplandı</span></div>
            <div className="progress-track"><div className="progress-fill" style={{width: `${((testIndex + 1) / questions.length) * 100}%`}} /></div>
            <h2 className="quiz-question">{questions[testIndex].soru}</h2>
            <div className="quiz-options">{questions[testIndex].secenekler.map((option, i)=><button key={i} className={`quiz-option ${answers[testIndex] === i ? "picked" : ""}`} onClick={() => setAnswers(old => ({...old, [testIndex]: i}))}><span className="option-letter">{String.fromCharCode(65+i)}</span><span>{option}</span>{answers[testIndex] === i && <span className="option-check">✓</span>}</button>)}</div>
            <div className="quiz-nav"><button className="secondary-button" disabled={testIndex === 0} onClick={() => setTestIndex(i => i - 1)}>← Önceki</button>
              {testIndex < questions.length - 1 ? <button className="primary-button compact" onClick={() => setTestIndex(i => i + 1)}>Sonraki soru →</button> : <button className="primary-button compact" onClick={() => setTestFinished(true)}>Testi bitir</button>}
            </div>
          </section>}
          {testMode && testFinished && <section className="results">
            <div className="result-summary"><span>TEST SONUCUN</span><strong>{score} / {questions.length}</strong><p>{score === questions.length ? "Harika! Tüm soruları doğru yanıtladın." : "Yanlışlarını incele, çözümleri okuyarak tekrar et."}</p></div>
            <div className="result-stats"><div><strong>{score}</strong><span>Doğru</span></div><div><strong>{questions.length-score}</strong><span>Yanlış / boş</span></div><div><strong>%{Math.round(score/questions.length*100)}</strong><span>Başarı</span></div></div>
            <h3>Cevapların ve çözümler</h3>
            {questions.map((q,i)=>{const right=correctIndex(q);const chosen=answers[i];const ok=chosen!==undefined&&chosen===right;return <div className={`review-card ${ok?"review-correct":"review-wrong"}`} key={i}>
              <div className="review-head"><strong>{i+1}. {q.soru}</strong><span>{ok?"Doğru":chosen===undefined?"Boş":"Yanlış"}</span></div>
              <p>Senin cevabın: <b>{chosen===undefined?"Cevaplanmadı":q.secenekler[chosen]}</b></p>
              <p>Doğru cevap: <b>{right>=0?q.secenekler[right]:q.dogru_cevap}</b></p>
              {q.cozum && <div className="review-solution"><b>Çözüm:</b> {q.cozum}</div>}
            </div>})}
            <div className="quiz-nav"><button className="secondary-button" onClick={() => {setTestFinished(false);setTestIndex(0);}}>Cevapları incele</button><button className="primary-button compact" onClick={() => {setTestMode(false);setTestFinished(false);}}>Nota dön</button></div>
          </section>}
        </article>
      </div>}
    </main>
  </div>;
}
