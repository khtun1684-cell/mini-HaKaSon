"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Image from "next/image";

type User = { id: string; email: string; username: string };
type Person = { userId: string; username: string; age?: number | null; bio?: string | null; profileImage?: string | null; distance?: string; interests: string[]; commonInterests: string[]; matchScore: number };
type Chat = { matchId: string; userId: string; username: string; age?: number | null };
type Message = { id: string; senderId: string; message: string; isRead: boolean; createdAt: string | Date };
type Tab = "home" | "discover" | "profile" | "chats" | "history" | "settings";
const choices = ["カフェ", "日本語", "ゲーム", "写真", "映画", "読書", "旅行", "散歩", "プログラミング", "アニメ"];
const navItems: { id: Tab; icon: string; label: string }[] = [
  { id: "home", icon: "⌂", label: "ホーム" }, { id: "discover", icon: "✳", label: "マッチ" },
  { id: "chats", icon: "▤", label: "チャット" }, { id: "history", icon: "◷", label: "履歴" }, { id: "settings", icon: "⚙", label: "設定" },
];

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "通信に失敗しました");
  return payload as T;
}

function Avatar({ name, size = "medium", image }: { name: string; size?: string; image?: string | null }) {
  return <div className={`avatar avatar-${["peach", "lilac", "mint", "violet"][name.charCodeAt(0) % 4]} avatar-${size}`} aria-label={`${name}のプロフィール`}>{image ? <Image src={image} alt="" fill unoptimized sizes="96px" /> : <span>{name?.[0] || "N"}</span>}</div>;
}

function PageTitle({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  return <div className="page-title"><p className="section-eyebrow">{eyebrow}</p><h1>{title}</h1><p className="page-subtitle">{subtitle}</p></div>;
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [activeTab, setActiveTab] = useState<Tab>("home");
  const [profile, setProfile] = useState({ username: "", bio: "", age: "", gender: "", profileImage: null as string | null, interests: [] as string[] });
  const [people, setPeople] = useState<Person[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [history, setHistory] = useState<{ id: string; action: string; username: string; createdAt: string }[]>([]);
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [settings, setSettings] = useState({ nearbyVisible: false, showAge: true });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadProfile = useCallback(async () => {
    const data = await api<{ profile: { username: string; bio?: string; age?: number | null; gender?: string | null; profileImage?: string | null }; interests: string[] }>("/api/profile");
    setProfile({ username: data.profile?.username ?? "", bio: data.profile?.bio ?? "", age: data.profile?.age ? String(data.profile.age) : "", gender: data.profile?.gender ?? "", profileImage: data.profile?.profileImage ?? null, interests: data.interests ?? [] });
  }, []);
  const loadPeople = useCallback(async () => { const data = await api<{ people: Person[] }>("/api/matches"); setPeople(data.people); }, []);
  const loadChats = useCallback(async () => { const data = await api<{ chats: Chat[] }>("/api/chats"); setChats(data.chats); }, []);
  const loadHistory = useCallback(async () => { const data = await api<{ history: { id: string; action: string; username: string; createdAt: string }[] }>("/api/history"); setHistory(data.history); }, []);

  useEffect(() => { api<{ user: User | null }>("/api/auth/me").then((data) => setUser(data.user)).catch(() => {}).finally(() => setAuthReady(true)); }, []);
  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([api<{ profile: { username: string; bio?: string; age?: number | null; gender?: string | null; profileImage?: string | null }; interests: string[] }>("/api/profile"), api<{ people: Person[] }>("/api/matches"), api<{ chats: Chat[] }>("/api/chats"), api<{ history: typeof history }>("/api/history"), api<{ settings: typeof settings }>("/api/settings")])
      .then(([profileData, peopleData, chatData, historyData, settingsData]) => {
        if (!active) return;
        setProfile({ username: profileData.profile?.username ?? "", bio: profileData.profile?.bio ?? "", age: profileData.profile?.age ? String(profileData.profile.age) : "", gender: profileData.profile?.gender ?? "", profileImage: profileData.profile?.profileImage ?? null, interests: profileData.interests ?? [] });
        setPeople(peopleData.people); setChats(chatData.chats); setHistory(historyData.history); setSettings(settingsData.settings);
      }).catch((e: Error) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [user]);
  useEffect(() => {
    if (!selectedChat) return;
    api<{ messages: Message[] }>(`/api/matches/${selectedChat.matchId}/messages`).then((data) => setMessages(data.messages)).catch((e: Error) => setError(e.message));
  }, [selectedChat]);

  const noticeBriefly = (text: string) => { setNotice(text); window.setTimeout(() => setNotice(""), 2600); };
  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const data = await api<{ user: User }>(`/api/auth/${authMode}`, { method: "POST", body: JSON.stringify({ email, password, username: profile.username || email.split("@")[0] }) });
      setUser(data.user); setProfile((p) => ({ ...p, username: data.user.username }));
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try { await api("/api/profile", { method: "PATCH", body: JSON.stringify({ ...profile, age: profile.age || null }) }); await loadProfile(); await loadPeople(); noticeBriefly("プロフィールを保存しました"); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function reactToPerson(person: Person, action: "like" | "pass") {
    try { const result = await api<{ matched: boolean }>("/api/matches", { method: "POST", body: JSON.stringify({ userId: person.userId, action }) });
      setPeople((list) => list.filter((item) => item.userId !== person.userId)); await loadHistory(); if (result.matched) { await loadChats(); noticeBriefly("マッチしました。チャットを始められます"); } else noticeBriefly(action === "like" ? "いいねを送信しました" : "次の人を表示します");
    } catch (e) { setError((e as Error).message); }
  }
  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selectedChat || !draft.trim()) return;
    try { const data = await api<{ message: Message }>(`/api/matches/${selectedChat.matchId}/messages`, { method: "POST", body: JSON.stringify({ message: draft.trim() }) }); setMessages((items) => [...items, data.message]); setDraft(""); }
    catch (e) { setError((e as Error).message); }
  }

  if (!authReady) return <main className="auth-wrap"><div className="auth-card">NearLink を読み込み中…</div></main>;
  if (!user) return <main className="auth-wrap"><form className="auth-card" onSubmit={submitAuth}>
    <div className="brand-mark auth-mark">N</div><p className="section-eyebrow">NEARBY CONNECTIONS</p><h1>{authMode === "register" ? "NearLinkをはじめる" : "おかえりなさい"}</h1>
    <p className="page-subtitle">共通の趣味から、近くの人とつながりましょう。</p>
    {authMode === "register" && <label className="field-label">ニックネーム<input value={profile.username} onChange={(e) => setProfile({ ...profile, username: e.target.value })} required maxLength={32} /></label>}
    <label className="field-label">メールアドレス<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
    <label className="field-label">パスワード<input type="password" autoComplete={authMode === "register" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} minLength={authMode === "register" ? 12 : undefined} required /></label>
    {error && <p className="error-note">{error}</p>}<button className="primary-button full-button" disabled={busy}>{busy ? "処理中…" : authMode === "register" ? "新規登録" : "ログイン"}</button>
    <button className="text-button auth-switch" type="button" onClick={() => { setAuthMode(authMode === "register" ? "login" : "register"); setError(""); }}>{authMode === "register" ? "登録済みの方はログイン" : "アカウントを作成する"}</button>
  </form></main>;

  const currentPerson = people[0];
  const toggleInterest = (tag: string) => setProfile((p) => ({ ...p, interests: p.interests.includes(tag) ? p.interests.filter((x) => x !== tag) : [...p.interests, tag] }));
  async function saveSettings(next = settings) {
    setSettings(next);
    try { await api("/api/settings", { method: "PATCH", body: JSON.stringify(next) }); noticeBriefly("プライバシー設定を保存しました"); }
    catch (e) { setError((e as Error).message); }
  }
  async function enableLocation() {
    if (!navigator.geolocation) { setError("この端末は位置情報に対応していません"); return; }
    navigator.geolocation.getCurrentPosition(async (position) => {
      try { await api("/api/location", { method: "PUT", body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude }) }); await saveSettings({ ...settings, nearbyVisible: true }); noticeBriefly("約1km単位で近くの人に表示します"); }
      catch (e) { setError((e as Error).message); }
    }, () => setError("位置情報の利用が許可されませんでした"), { enableHighAccuracy: false, timeout: 10000 });
  }
  async function logout() { await api("/api/auth/logout", { method: "POST" }); setUser(null); setActiveTab("home"); }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    try { await api("/api/auth/password", { method: "PATCH", body: JSON.stringify({ currentPassword, newPassword }) }); setCurrentPassword(""); setNewPassword(""); noticeBriefly("パスワードを変更しました。他の端末のセッションは終了しました"); }
    catch (e) { setError((e as Error).message); }
  }

  function renderContent() {
    if (activeTab === "profile") return <section className="content-page"><PageTitle eyebrow="あなたについて" title="プロフィール" subtitle="趣味や自己紹介を登録して、共通点を見つけてもらいましょう。" />
      <form className="profile-form" onSubmit={saveProfile}><div className="profile-photo-row"><Avatar name={profile.username || user!.username} image={profile.profileImage} size="large" /><div><strong>{profile.username || user!.username}</strong><p>プロフィール情報はD1に保存されます</p></div></div>
        <label className="field-label">プロフィール画像<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; const form = new FormData(); form.set("image", file); try { const response = await fetch("/api/profile/image", { method: "POST", body: form }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "画像を保存できませんでした"); setProfile((p) => ({ ...p, profileImage: data.image })); } catch (reason) { setError((reason as Error).message); } }} /></label>
        <label className="field-label">ニックネーム<input value={profile.username} onChange={(e) => setProfile({ ...profile, username: e.target.value })} maxLength={32} required /></label>
        <label className="field-label">自己紹介<textarea value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} rows={4} maxLength={500} /><span className="character-count">{profile.bio.length}/500</span></label>
        <label className="field-label">年齢（18歳以上）<input type="number" min="18" max="120" value={profile.age} onChange={(e) => setProfile({ ...profile, age: e.target.value })} /></label>
        <label className="field-label">性別（任意）<select value={profile.gender} onChange={(e) => setProfile({ ...profile, gender: e.target.value })}><option value="">回答しない</option><option value="女性">女性</option><option value="男性">男性</option><option value="ノンバイナリー">ノンバイナリー</option><option value="その他">その他</option></select></label>
        <div className="field-label">好きなこと<div className="interest-picker">{choices.map((tag) => <button type="button" key={tag} className={`interest-chip ${profile.interests.includes(tag) ? "selected" : ""}`} onClick={() => toggleInterest(tag)}>{profile.interests.includes(tag) ? "✓ " : "+ "}{tag}</button>)}</div></div>
        {error && <p className="error-note">{error}</p>}<button className="primary-button full-button" disabled={busy}>プロフィールを保存</button><p className="privacy-note">🔒 正確な位置情報は他のユーザーに公開されません</p>
      </form></section>;
    if (activeTab === "discover") return <section className="content-page"><PageTitle eyebrow="おすすめ" title="共通点のある人" subtitle="好きなことが近い人を見つけて、気軽につながりましょう。" />
      {currentPerson ? <article className="match-card"><div className="match-cover cover-lilac"><div className="cover-orbit orbit-one" /><div className="cover-orbit orbit-two" /><Avatar name={currentPerson.username} image={currentPerson.profileImage} size="xlarge" /><span className="distance-pill">⌖ {currentPerson.distance}</span><span className="match-score">{currentPerson.matchScore}%<small>相性</small></span></div>
        <div className="match-details"><div className="person-heading"><div><h2>{currentPerson.username}{currentPerson.age ? <span className="person-age">{currentPerson.age}歳</span> : null}</h2><p>近くのユーザー</p></div></div><p className="person-intro">{currentPerson.bio || "プロフィールを準備中です。"}</p>
          <div className="common-box"><div className="common-heading"><span>✦</span><strong>あなたとの共通点</strong><span>{currentPerson.commonInterests.length}個</span></div><div className="tag-row">{currentPerson.commonInterests.length ? currentPerson.commonInterests.map((tag) => <span key={tag}>{tag}</span>) : <span>これから見つけましょう</span>}</div></div>
          <div className="match-actions"><button className="outline-small" onClick={() => reactToPerson(currentPerson, "pass")}>次の人</button><button className="primary-button" onClick={() => reactToPerson(currentPerson, "like")}>♡ いいね</button></div></div></article> : <div className="empty-hint"><span>✦</span><p>{profile.interests.length ? "おすすめできるユーザーがまだいません。" : "プロフィールに好きなことを登録すると、おすすめを表示できます。"}</p><button className="text-button" onClick={() => setActiveTab("profile")}>プロフィールを編集 →</button></div>}</section>;
    if (activeTab === "chats" && selectedChat) return <section className="content-page chat-page"><div className="chat-header"><button className="back-button" onClick={() => setSelectedChat(null)}>‹</button><Avatar name={selectedChat.username} size="small" /><div className="chat-person-name"><strong>{selectedChat.username}</strong><small>マッチ済み</small></div></div><div className="chat-stream"><div className="day-divider"><span>メッセージ</span></div>{messages.length ? messages.map((item) => <div key={item.id} className={`message-row ${item.senderId === user!.id ? "mine" : "theirs"}`}><div className="message-bubble">{item.message}<small className="message-time">{new Date(item.createdAt).toLocaleString("ja-JP")}{item.senderId === user!.id && item.isRead ? " · 既読" : ""}</small></div></div>) : <div className="chat-empty"><span>👋</span><h2>会話をはじめましょう</h2><p>共通点の話題から気軽に送ってみましょう。</p></div>}</div><form className="chat-composer" onSubmit={sendMessage}><input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={2000} placeholder="メッセージを入力..." /><button className="send-button" disabled={!draft.trim()}>➤</button></form></section>;
    if (activeTab === "chats") return <section className="content-page"><PageTitle eyebrow="つながり" title="チャット" subtitle="相互にマッチした人との会話です。" />{chats.length ? <div className="conversation-list">{chats.map((chat) => <button key={chat.matchId} className="conversation-row" onClick={() => setSelectedChat(chat)}><Avatar name={chat.username} /><div className="conversation-copy"><strong>{chat.username}</strong><p>メッセージを確認する</p></div><span>›</span></button>)}</div> : <div className="empty-hint"><span>✉️</span><p>相互にマッチすると、ここでチャットできます。</p><button className="text-button" onClick={() => setActiveTab("discover")}>近くの人を探す →</button></div>}</section>;
    if (activeTab === "history") return <section className="content-page"><PageTitle eyebrow="いつでも再開できます" title="マッチング履歴" subtitle="いいね・スキップした相手の履歴です。" />{history.length ? history.map((item) => <div className="history-row" key={item.id}><Avatar name={item.username} size="small" /><div className="history-copy"><strong>{item.username}</strong><span>{item.action === "like" ? "いいね" : "スキップ"} · {new Date(item.createdAt).toLocaleDateString("ja-JP")}</span></div></div>) : <div className="empty-hint"><p>マッチング履歴はまだありません。</p></div>}</section>;
    if (activeTab === "settings") return <section className="content-page"><PageTitle eyebrow="自分に合った使い方" title="設定" subtitle="アカウントとプライバシーを管理します。" />
      <div className="settings-group"><h3>プロフィール・プライバシー</h3><button onClick={() => setActiveTab("profile")}>✎ <span><strong>プロフィール</strong><small>名前、自己紹介、趣味を編集</small></span><b>›</b></button><button onClick={() => saveSettings({ ...settings, showAge: !settings.showAge })}>🔒 <span><strong>年齢を表示</strong><small>{settings.showAge ? "表示中" : "非表示"}</small></span><b>{settings.showAge ? "ON" : "OFF"}</b></button><button onClick={() => saveSettings({ ...settings, nearbyVisible: !settings.nearbyVisible })}>📍 <span><strong>近くの人に表示</strong><small>{settings.nearbyVisible ? "表示中（約1km単位）" : "非表示"}</small></span><b>{settings.nearbyVisible ? "ON" : "OFF"}</b></button><button onClick={enableLocation}>⌖ <span><strong>位置情報を更新</strong><small>同意した場合のみ、約1km単位で保存</small></span><b>›</b></button></div>
      <div className="settings-group"><h3>アカウント</h3><p className="account-email">ログイン中: {user!.email}</p><form className="password-form" onSubmit={changePassword}><label className="field-label">現在のパスワード<input type="password" autoComplete="current-password" minLength={12} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required /></label><label className="field-label">新しいパスワード<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /></label><button className="outline-small">パスワードを変更</button></form><button onClick={logout}>↪ <span><strong>ログアウト</strong><small>この端末のセッションを終了</small></span><b>›</b></button></div></section>;
    return <section className="home-content"><div className="welcome-row"><div><p className="section-eyebrow">NEARBY CONNECTIONS</p><h1>こんにちは、{profile.username || user!.username}さん 👋</h1><p className="page-subtitle">今日も、共通点から新しいつながりを。</p></div><Avatar name={profile.username || user!.username} image={profile.profileImage} size="small" /></div>
      <div className="hero-banner"><div className="hero-copy"><span className="hero-label"><i /> 近くの人とつながろう</span><h2>共通点から、<br />会話がはじまる。</h2><p>好きなことをきっかけに、<br className="desktop-only" />近くにいる人と出会ってみませんか？</p><button className="hero-button" onClick={() => setActiveTab("discover")}>マッチングを始める <span>→</span></button></div><div className="hero-art" aria-hidden="true"><div className="art-ring ring-a" /><div className="art-ring ring-b" /><div className="art-center">✦</div></div></div>
      <div className="stats-row"><div className="stat-card"><span className="stat-icon soft-purple">✳</span><div><strong>{people.length}人</strong><small>おすすめの人</small></div></div><div className="stat-card"><span className="stat-icon soft-peach">✉</span><div><strong>{chats.length}人</strong><small>マッチ済み</small></div></div><button className="profile-progress" onClick={() => setActiveTab("profile")}><span className="progress-ring">{profile.interests.length ? 80 : 40}<small>%</small></span><span><strong>プロフィール</strong><small>完成させよう →</small></span></button></div>
      <div className="section-heading"><div><p className="section-eyebrow">あなたにおすすめ</p><h2>今日のマッチング</h2></div><button className="text-button" onClick={() => setActiveTab("discover")}>すべて見る →</button></div>
      {people.length ? <div className="recommend-grid">{people.slice(0, 2).map((person) => <button className="recommend-card" key={person.userId} onClick={() => setActiveTab("discover")}><div className="recommend-art cover-lilac"><Avatar name={person.username} size="large" /><span className="match-score">{person.matchScore}%</span></div><div className="recommend-copy"><strong>{person.username}</strong><p>{person.commonInterests.slice(0, 3).map((tag) => <i key={tag}>{tag}</i>)}</p></div></button>)}</div> : <div className="empty-hint"><p>プロフィールの趣味を登録すると、おすすめが表示されます。</p><button className="text-button" onClick={() => setActiveTab("profile")}>趣味を登録 →</button></div>}</section>;
  }

  return <main className="app-background"><div className="app-shell"><aside className="sidebar"><button className="brand" onClick={() => setActiveTab("home")}><span className="brand-mark">N</span><span>Near<span>Link</span><small>NEARBY CONNECTIONS</small></span></button><p className="sidebar-caption">MENU</p><nav className="side-nav" aria-label="メインメニュー">{navItems.map((item) => <button key={item.id} className={activeTab === item.id ? "active" : ""} onClick={() => { setActiveTab(item.id); if (item.id !== "chats") setSelectedChat(null); }}><span>{item.icon}</span>{item.label}</button>)}</nav><div className="sidebar-spacer" /><button className="sidebar-profile" onClick={() => setActiveTab("profile")}><Avatar name={profile.username || user!.username} image={profile.profileImage} size="small" /><span><strong>{profile.username || user!.username}</strong><small>プロフィール</small></span><b>⌄</b></button><div className="sidebar-foot">つながりは、近くに。</div></aside>
    <div className="main-column"><header className="topbar"><button className="mobile-brand" onClick={() => setActiveTab("home")}><span className="brand-mark">N</span><strong>Near<span>Link</span></strong></button><div className="location-display"><span>⌖</span><div><small>プライバシー</small><strong>距離は概算で表示</strong></div></div><button className="top-avatar" onClick={() => setActiveTab("profile")} aria-label="プロフィール"><Avatar name={profile.username || user!.username} image={profile.profileImage} size="small" /></button></header><div className="main-scroll">{error && <p className="global-error" role="alert">{error}<button onClick={() => setError("")}>×</button></p>}{renderContent()}</div></div></div>
    <nav className="mobile-nav" aria-label="メインメニュー">{navItems.map((item) => <button key={item.id} className={activeTab === item.id ? "active" : ""} onClick={() => { setActiveTab(item.id); if (item.id !== "chats") setSelectedChat(null); }}><span>{item.icon}</span><small>{item.label}</small></button>)}</nav>{notice && <div className="toast-message">✓ {notice}</div>}</main>;
}
