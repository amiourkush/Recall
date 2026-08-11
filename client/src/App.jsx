import React, { useEffect, useMemo, useRef, useState } from "react";
import api, { setToken } from "./api";

const PLATFORMS = ["Codeforces", "LeetCode", "AtCoder", "CodeChef", "GeeksforGeeks", "CSES", "HackerRank", "Other"];
const PLATFORM_LOGOS = {
  Codeforces: "/platforms/codeforces.png",
  LeetCode: "/platforms/leetcode.png",
  CodeChef: "/platforms/codechef.svg",
  GeeksforGeeks: "/platforms/geeksforgeeks.svg",
};
const intervals = [2, 7, 21, 45, 90];
const blank = { url: "", title: "", platform: "Codeforces", contestId: "", index: "", rating: "", tags: [], solved: false, notes: "", bookmarked: false, noteImages: [] };
const isDue = p => p.bookmarked && p.nextReviewAt && new Date(p.nextReviewAt) <= new Date();

function Icon({ name, size = 18, fill = "none" }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill, stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  const paths = {
    list: <><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></>,
    bookmark: <path d="M6 4.5A2.5 2.5 0 0 1 8.5 2h7A2.5 2.5 0 0 1 18 4.5V22l-6-3.6L6 22Z" fill="currentColor" stroke="none" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    external: <><path d="M14 4h6v6M10 14 20 4M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    note: <><path d="M5.5 3.5h13A2.5 2.5 0 0 1 21 6v12a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18V6a2.5 2.5 0 0 1 2.5-2.5Z" fill="currentColor" stroke="none" /><path d="M7.5 8h9M7.5 12h9M7.5 16h6" fill="none" stroke="#11100f" strokeWidth="1.6" strokeLinecap="round" /></>,
    shuffle: <><path d="M16 3h5v5M4 20l5.5-5.5a4 4 0 0 1 5.7 0L21 20M4 4l5.5 5.5a4 4 0 0 0 5.7 0L21 4" /></>,
    chart: <><path d="M4 19V5M4 19h16M7 15l3-4 3 2 4-6" /></>,
    star: <path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.15 1 5.85L12 16.95 6.75 19.7l1-5.85L3.5 9.7l5.9-.9L12 3.5Z" />,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9" r="1.4" /><path d="m21 15-5-5L5 20" /></>,
    camera: <><path d="M4 7h4l2-2h4l2 2h4v12H4z" /><circle cx="12" cy="13" r="3.5" /></>,
    eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" /></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

function PlatformIcon({ platform, size = "sm" }) {
  const src = PLATFORM_LOGOS[platform];
  if (!src) return null;
  return <img className={`platform-logo ${size}`} src={src} alt={platform} title={platform} />;
}

function AuthPage({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", handle: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const body = mode === "login"
        ? { email: form.email, password: form.password }
        : { ...form, handle: form.handle.replace(/^@/, "").trim() };
      const { data } = await api.post(endpoint, body);
      localStorage.setItem("cp_token", data.token);
      setToken(data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return <div className="auth-shell-v11">
    <div className="auth-art-v11">
      <img src="/assets/recall-wolf.png" alt="" />
      <div className="auth-art-glow"></div>
      <div className="auth-art-streak streak-one"></div>
      <div className="auth-art-streak streak-two"></div>
      <div className="auth-art-streak streak-three"></div>
    </div>

    <form className="auth-card-v11" onSubmit={submit}>
      <div className="auth-wordmark">Recall</div>

      <div className="auth-tabs-v11">
        <button type="button" className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError("") }}>Log in</button>
        <button type="button" className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setError("") }}>Sign up</button>
      </div>

      {mode === "register" && <>
        <label>Name<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Your name" /></label>
        <label>Handle
          <div className="handle-input"><span>@</span><input required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" value={form.handle.replace(/^@/, "")} onChange={e => setForm({ ...form, handle: e.target.value.replace(/[^a-zA-Z0-9_]/g, "") })} placeholder="your_handle" /></div>
          <small className="handle-help">3–20 letters, numbers or underscores</small>
        </label>
      </>}

      <label>Email<input required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></label>
      <label>Password<input required minLength={6} type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="At least 6 characters" /></label>

      {error && <div className="error-box">{error}</div>}
      <button className="auth-submit-v11" disabled={loading}>{loading ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
    </form>
  </div>;
}

function AddProblem({ onSaved, onClose }) {
  const [mode, setMode] = useState("Codeforces"), [form, setForm] = useState({ ...blank }), [fetching, setFetching] = useState(false), [saving, setSaving] = useState(false), [message, setMessage] = useState("");
  const update = (k, v) => setForm(f => ({ ...f, [k]: v }));
  async function fetchDetails() { setMessage(""); if (!form.url.trim()) return setMessage("Paste a Codeforces link first."); setFetching(true); try { const { data } = await api.post("/problems/preview", { url: form.url.trim() }); if (data.manual) throw new Error(data.message); setForm(f => ({ ...f, ...data.data, platform: "Codeforces" })); } catch (e) { setMessage(e.response?.data?.message || e.message || "Could not fetch this Codeforces problem."); } finally { setFetching(false); } }
  async function save(e) { e.preventDefault(); setMessage(""); if (!form.url.trim() || !form.title.trim()) return setMessage("Title and link are required."); setSaving(true); try { const { data } = await api.post("/problems", { ...form, platform: mode }); onSaved(data); } catch (e) { setMessage(e.response?.data?.message || "Could not save problem"); } finally { setSaving(false); } }
  function choose(next) { setMode(next); setMessage(""); setForm({ ...blank, platform: next }); }
  const manual = mode !== "Codeforces";
  return <div className="overlay add-overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}><form className="add-modal" onSubmit={save}><div className="modal-top"><div><span className="eyebrow">ADD PROBLEM</span><h2>Put a question on the shelf</h2></div><button type="button" className="icon-button" onClick={onClose}><Icon name="close" /></button></div><div className="platform-tabs">{PLATFORMS.map(p => <button key={p} type="button" className={mode === p ? "active" : ""} onClick={() => choose(p)}><PlatformIcon platform={p} /><span>{p}</span></button>)}</div>{manual ? <><label className="field">Title<input autoFocus required value={form.title} onChange={e => update("title", e.target.value)} placeholder="Problem title" /></label><label className="field">Link<input required value={form.url} onChange={e => update("url", e.target.value)} placeholder={`Paste ${mode} link`} /></label></> : <><label className="field">Codeforces link<input autoFocus value={form.url} onChange={e => update("url", e.target.value)} placeholder="https://codeforces.com/problemset/problem/..." /></label><button type="button" className="fetch-button" onClick={fetchDetails} disabled={fetching}><Icon name="search" size={15} />{fetching ? "Fetching…" : "Fetch from Codeforces"}</button>{form.title && <div className="fetched-title"><PlatformIcon platform="Codeforces" /><strong>{form.title}</strong><span>Fetched ✓</span></div>}</>}{message && <div className="notice">{message}</div>}<div className="add-footer"><div className="add-toggles"><label><input type="checkbox" checked={form.bookmarked} onChange={e => update("bookmarked", e.target.checked)} /><span>★</span> Revisit</label><label><input type="checkbox" checked={form.solved} onChange={e => update("solved", e.target.checked)} /><span>✓</span> Solved</label></div><div className="modal-actions"><button type="button" onClick={onClose}>Cancel</button><button className="primary" disabled={saving}>{saving ? "Saving…" : "Add problem"}</button></div></div></form></div>;
}

async function compressImage(file) {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  const bitmap = await createImageBitmap(file); const max = 1100; const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height)); const canvas = document.createElement("canvas"); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale); const ctx = canvas.getContext("2d"); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); const dataUrl = canvas.toDataURL("image/webp", .72); return { dataUrl, name: file.name || "screenshot.jpg" };
}

function NotesModal({ problem, onClose, onSaved }) {
  const [notes, setNotes] = useState(problem.notes || ""), [images, setImages] = useState(problem.noteImages || []), [saving, setSaving] = useState(false), [error, setError] = useState(""), [viewer, setViewer] = useState(null); const fileRef = useRef(null);
  async function removeImage(index) {
  const image = images[index];

  if (!image?.publicId) {
    setImages(xs => xs.filter((_, i) => i !== index));
    return;
  }

  setError("");

  // Remove from UI immediately
  setImages(prev => prev.filter((_, i) => i !== index));

  if (viewer === index) {
    setViewer(null);
  } else if (viewer !== null && viewer > index) {
    setViewer(viewer - 1);
  }

  try {
    await api.delete(
      `/problems/${problem._id}/note-images`,
      {
        params: {
          publicId: image.publicId
        }
      }
    );
  } catch (e) {
    // If server deletion failed, restore the image
    setImages(prev => {
      const next = [...prev];
      next.splice(index, 0, image);
      return next;
    });

    setError(
      e.response?.data?.message ||
      "Could not delete screenshot"
    );
  }
}
  useEffect(() => { setNotes(problem.notes || ""); setImages(Array.isArray(problem.noteImages) ? problem.noteImages : []); setViewer(null); setError("") }, [problem._id]);
  useEffect(() => { const onKey = e => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey) }, [onClose]);
 async function addFiles(files) {
  setError("");

  try {
    const picked = Array.from(files || []);

    if (!picked.length) return;

    if (images.length + picked.length > 12) {
      setError("You can attach up to 12 screenshots to one note.");
      return;
    }

    for (const file of picked) {

      // 1. Compress image in browser
      const converted = await compressImage(file);

      // 2. Show local preview IMMEDIATELY
      const tempId = `temp-${Date.now()}-${Math.random()}`;

      const tempImage = {
        tempId,
        url: converted.dataUrl,
        name: converted.name,
        uploading: true
      };

      setImages(prev => [...prev, tempImage]);

      try {

        // 3. Get signed Cloudinary upload information
        const { data: signatureData } = await api.get(
          `/problems/${problem._id}/note-images/signature`
        );

        // 4. Upload DIRECTLY to Cloudinary
        const formData = new FormData();

        formData.append("file", converted.dataUrl);
        formData.append("api_key", signatureData.apiKey);
        formData.append("timestamp", signatureData.timestamp);
        formData.append("signature", signatureData.signature);
        formData.append("folder", signatureData.folder);

        const cloudinaryResponse = await fetch(
          `https://api.cloudinary.com/v1_1/${signatureData.cloudName}/image/upload`,
          {
            method: "POST",
            body: formData
          }
        );

        if (!cloudinaryResponse.ok) {
          throw new Error("Cloudinary upload failed");
        }

        const uploaded = await cloudinaryResponse.json();

        // 5. Save ONLY metadata to MongoDB
        const { data } = await api.post(
          `/problems/${problem._id}/note-images`,
          {
            url: uploaded.secure_url,
            publicId: uploaded.public_id,
            name: converted.name
          }
        );

        // 6. Replace temporary preview with real Cloudinary image
        setImages(prev =>
          prev.map(img =>
            img.tempId === tempId
              ? data.image
              : img
          )
        );

      } catch (uploadError) {

        // Upload failed → remove temporary preview
        setImages(prev =>
          prev.filter(img => img.tempId !== tempId)
        );

        throw uploadError;
      }
    }

  } catch (e) {
    setError(
      e.response?.data?.message ||
      e.message ||
      "Could not upload screenshot"
    );
  }
}
  function onPaste(e) { const imgs = Array.from(e.clipboardData?.items || []).filter(i => i.type.startsWith("image/")).map(i => i.getAsFile()).filter(Boolean); if (imgs.length) { e.preventDefault(); addFiles(imgs); } }
  async function save(){
  setSaving(true);
  setError("");

  try{
    const {data}=await api.put(
      `/problems/${problem._id}`,
      {
        notes
      }
    );

    onSaved(data);

  }catch(e){
    setError(
      e.response?.data?.message ||
      "Could not save notes"
    );

  }finally{
    setSaving(false);
  }
}
 return <div className="overlay note-overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}><div className="notes-modal" role="dialog" aria-modal="true"><div className="notes-head"><div><span className="eyebrow">NOTES</span><h2>{problem.title}</h2></div><button className="icon-button" onClick={onClose}><Icon name="close" /></button></div><textarea autoFocus value={notes} onChange={e => setNotes(e.target.value)} onPaste={onPaste} placeholder="Write the key idea, the thing you missed, or the pattern you want to remember…" /><div className="attachment-area">{images.map((img, i) => <div className="thumb-wrap" key={`${img.name}-${i}`}><button className="thumb" type="button" onClick={() => setViewer(i)}><img src={img.url} alt="Note attachment" /><span>{i + 1}</span></button><button className="thumb-remove" type="button" onClick={() => removeImage(i)} title="Remove screenshot">×</button></div>)}<button className="add-shot" type="button" onClick={() => fileRef.current?.click()}><Icon name="camera" size={18} /><span>Add screenshot</span></button><input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={e => { addFiles(e.target.files); e.target.value = "" }} /></div>{error && <div className="note-error">{error}</div>}<div className="notes-foot"><span>{images.length ? `${images.length} screenshot${images.length > 1 ? "s" : ""} attached` : "Paste a screenshot here or add one from your computer"}</span><div><button className="secondary" onClick={onClose}>Cancel</button><button className="primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button></div></div></div>{viewer !== null && <div className="image-viewer" onMouseDown={e => e.target === e.currentTarget && setViewer(null)}><button className="viewer-close" onClick={() => setViewer(null)}><Icon name="close" /></button><img src={images[viewer].url} alt="Screenshot" /><div className="viewer-nav">{viewer > 0 && <button onClick={() => setViewer(viewer - 1)}>←</button>}<span>{viewer + 1} / {images.length}</span>{viewer < images.length - 1 && <button onClick={() => setViewer(viewer + 1)}>→</button>}</div></div>}</div>;
}

function ProblemRow({ p, onBookmark, onNotes, onDelete }) { return <div className="problem-row"><a className="problem-title" href={p.url} target="_blank" rel="noreferrer"><PlatformIcon platform={p.platform} size="row" /><strong>{p.title}</strong></a><button className={`row-icon note-col ${Boolean(String(p.notes || "").trim() || (Array.isArray(p.noteImages) && p.noteImages.length)) ? "has" : ""}`} onClick={() => onNotes(p)} title="Notes"><Icon name="note" size={23} /></button><button className={`row-icon bookmark-col ${p.bookmarked ? "saved" : ""}`} onClick={() => onBookmark(p)} title={p.bookmarked ? "Remove from revision" : "Mark for revision"}><Icon name="bookmark" size={23} fill={p.bookmarked ? "currentColor" : "none"} /></button><a className="row-icon open" href={p.url} target="_blank" rel="noreferrer" title="Open problem"><Icon name="external" size={19} /></a><button className="row-icon delete" onClick={() => onDelete(p)} title="Delete"><Icon name="trash" size={16} /></button></div> }

function RevisionPage({ problems, onPracticeReview, onOpenNotes }) {
  const [session, setSession] = useState([]);

  function choose() {
    const pool = [...problems].sort(() => Math.random() - 0.5);
    setSession(pool.slice(0, 5));
  }

  useEffect(() => { choose(); }, [problems.length]);

  async function finish(p, result) {
    try {
      await onPracticeReview(p, result);
      setSession(prev => prev.filter(x => x._id !== p._id));
    } catch { }
  }

  return <div className="revision-page">
    <div className="revision-head-v8">
      <div><h1>Revision <span className="rainbow-spark">✦</span></h1></div>
      <button className="another-five" onClick={choose} title="Another 5"><Icon name="shuffle" size={18} /></button>
    </div>

    {session.length === 0 ? <div className="revision-complete-v8">
      <div className="complete-confetti"><i>✦</i><i>•</i><i>✦</i><i>•</i><i>✦</i></div>
      <div className="complete-mascot">૮ ˶ᵔ ᵕ ᵔ˶ ა</div>
      <h2>Five little wins. ✨</h2>
      <p>Practice is never part of your official Recall rating.</p>
      <button className="another-five big" onClick={choose}><Icon name="shuffle" size={18} /> Give me another 5</button>
    </div> :
      <div className="revision-list-v8">
        {session.map((p, i) => <article className={`revision-row-v8 accent-${i % 5}`} key={p._id}>
          <div className="revision-index">{String(i + 1).padStart(2, "0")}</div>
          <div className="revision-question" onClick={() => window.open(p.url, "_blank", "noopener,noreferrer")}>
            <div className="revision-title-line"><PlatformIcon platform={p.platform} size="sm" /><h3>{p.title}</h3></div>
            <span>{Math.floor((Date.now() - new Date(p.lastReviewedAt || p.createdAt).getTime()) / 86400000)} days since last visit</span>
          </div>
          <div className="revision-actions">
            <button className={`rev-icon note ${p.notes || p.noteImages?.length ? "has-note" : ""}`} title="Notes" onClick={() => onOpenNotes(p)}><Icon name="note" size={19} /></button>
            <button className="rev-icon open" title="Open problem" onClick={() => window.open(p.url, "_blank", "noopener,noreferrer")}><Icon name="external" size={18} /></button>
            <button className="rev-icon remember" title="I remembered" onClick={() => finish(p, "remembered")}><span>✓</span></button>
            <button className="rev-icon revisit" title="I forgot" onClick={() => finish(p, "forgotten")}><span>↻</span></button>
          </div>
        </article>)}
      </div>}

    {session.length > 0 && <div className="revision-bottom-v8">
      <span>Practice only · no Recall rating change</span>
      <button onClick={choose}><Icon name="shuffle" size={15} /> Another 5</button>
    </div>}
  </div>;
}

function RecallMascot({ level = "Rookie", size = 44 }) {
  const colors = {
    Rookie: "#ffd43b",
    Hunter: "#ff5d68",
    Warrior: "#ffb52e",
    Master: "#e83b3b",
    Elite: "#ff8b24",
    Apex: "#ffcf33"
  };
  const c = colors[level] || colors.Rookie;
  return <div className={`recall-mascot mascot-${level.toLowerCase()}`} style={{ width: size, height: size, background: c }} aria-label={level}>
    <div className="mascot-cap"></div><span className="eye e1"></span><span className="eye e2"></span><span className="mouth"></span>
  </div>;
}

const recallLevel = rating => rating < 1000 ? "Rookie" : rating < 1200 ? "Hunter" : rating < 1300 ? "Warrior" : rating < 1400 ? "Master" : rating < 1500 ? "Elite" : "Apex";
const ageForRating = rating => rating < 900 ? 5 : rating < 1000 ? 10 : rating < 1100 ? 15 : rating < 1200 ? 20 : rating < 1300 ? 30 : rating < 1400 ? 45 : rating < 1500 ? 60 : 90;

function formatDateTime(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(value));
}
function countdown(value) {
  const ms = Math.max(0, new Date(value).getTime() - Date.now());
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  return `${h}h ${m}m ${s}s`;
}

function RecallPage({ onOpenNotes, onRatingUpdate }) {
  const [status, setStatus] = useState(null), [attempt, setAttempt] = useState(null), [answers, setAnswers] = useState({}), [leaderboard, setLeaderboard] = useState([]), [loading, setLoading] = useState(true), [starting, setStarting] = useState(false), [submitting, setSubmitting] = useState(false), [error, setError] = useState(""), [tick, setTick] = useState(Date.now()), [tab, setTab] = useState("test"), [leaderboardWeek, setLeaderboardWeek] = useState(null), [leaderboardLoaded, setLeaderboardLoaded] = useState(false), [starredUsers, setStarredUsers] = useState([]);

  async function load() {
    setLoading(true); setError("");
    try {
      const { data } = await api.get("/recall/status");
      setStatus(data); setAttempt(data.attempt || null); onRatingUpdate?.(data.rating || 800, data.level || recallLevel(data.rating || 800));
      if (tab === "ranking" || (!data.test.isOpen && new Date() >= new Date(data.test.closesAt))) {
        const lb = await api.get("/recall/leaderboard"); setLeaderboard(lb.data.rows || []); setLeaderboardWeek(lb.data.weekKey || null); setLeaderboardLoaded(true);
        const st = await api.get("/users/me/stars"); setStarredUsers(st.data.users || []);
      }
    } catch (e) { setError(e.response?.data?.message || "Could not load Recall."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); const id = setInterval(() => setTick(Date.now()), 1000); return () => clearInterval(id) }, [tab]);

  async function start() {
    setStarting(true); setError("");
    try { const { data } = await api.post("/recall/start"); setAttempt(data); }
    catch (e) { setError(e.response?.data?.message || "Could not start Recall."); }
    finally { setStarting(false) }
  }
  async function submit() {
    if (Object.keys(answers).length < 5) return setError("Mark every question before submitting.");
    setSubmitting(true); setError("");
    try { const { data } = await api.post("/recall/submit", { answers }); setAttempt(data.attempt); setAnswers({}); await load(); }
    catch (e) { setError(e.response?.data?.message || "Could not submit Recall."); }
    finally { setSubmitting(false) }
  }

  if (loading) return <div className="recall-page"><div className="empty"><div className="spinner" /></div></div>;
  const open = status?.test?.isOpen;
  const closed = status && !open && Date.now() >= new Date(status.test.closesAt).getTime();
  const waiting = status && !open && !closed;
  const canStart = (status?.eligibleCount || 0) >= 5;

  return <div className="recall-page">
    <div className="recall-page-head">

      <div><span className="eyebrow">WEEKLY MEMORY TEST</span><h1>Recall</h1><p>One official test. Friday only. Open for 24 hours.</p></div>
      <div className="recall-level-pill"><RecallMascot level={status?.level} /><div><b>{status?.level}</b><span>{status?.rating} rating</span></div></div>
    </div>

    <div className="recall-tabs-v11">
      <button className={tab === "test" ? "active" : ""} onClick={() => setTab("test")}>Test</button>
      <button className={tab === "ranking" ? "active" : ""} onClick={() => setTab("ranking")}>Ranking</button>
    </div>

    {error && <div className="recall-error">{error}</div>}

    {tab === "test" && <div className="recall-test-pane">
      {waiting && <section className="recall-upcoming">
        <div className="upcoming-color"></div>
        <span className="eyebrow">NEXT TEST</span>
        <h2>Friday</h2>
        <strong>{formatDateTime(status.test.opensAt)}</strong>
        <div className="upcoming-countdown">{countdown(status.test.opensAt)}</div>
        <p>Recall opens at 12:00 AM IST and closes exactly 24 hours later.</p>
      </section>}

      {open && !attempt && <section className="recall-start">
        <div className="recall-start-art"><RecallMascot level={status.level} size={86} /></div>
        <div className="recall-start-copy"><span className="eyebrow">RECALL TEST</span><h2>Five questions.</h2><p>A is at least <b>{status.minimumAge} days</b> old. The rest stretch further back, with E being your oldest eligible problem.</p><div className="test-meta"><span>5 questions</span><span>24 hours</span><span>Rating {status.rating}</span></div>
          {!canStart && <div className="recall-warning">You need 5 problems that are at least {status.minimumAge} days old. You currently have {status.eligibleCount}.</div>}
          <button className="primary recall-start-btn" disabled={!canStart || starting} onClick={start}>{starting ? "Opening…" : "Start Recall →"}</button></div>
      </section>}

      {open && attempt && !attempt.submittedAt && <section className="official-test">
        <div className="test-topline"><div><span className="eyebrow">OFFICIAL RECALL</span><h2>Remember or forget.</h2></div><div className="test-timer">{countdown(status.test.closesAt)}</div></div>
        <div className="official-list">
          {attempt.questions.map((q, i) => <article className={`official-row q-${i}`} key={String(q.problemId)}>
            <div className="official-index">{String(i + 1).padStart(2, "0")}</div>
            <div className="official-problem" onClick={() => window.open(q.url, "_blank", "noopener,noreferrer")}><div className="revision-title-line"><PlatformIcon platform={q.platform} /><h3>{q.title}</h3></div><span>{q.ageDays} days since last visit {q.bookmarked ? " · ★ important" : ""}</span></div>
            <button className={`answer-btn remembered ${answers[String(q.problemId)] === "remembered" ? "selected" : ""}`} onClick={() => setAnswers(a => ({ ...a, [q.problemId]: "remembered" }))}>✓</button>
            <button className={`answer-btn forgotten ${answers[String(q.problemId)] === "forgotten" ? "selected" : ""}`} onClick={() => setAnswers(a => ({ ...a, [q.problemId]: "forgotten" }))}>↻</button>
            <button className={`rev-icon note ${q.hasNote ? "has-note" : ""}`} onClick={() => onOpenNotes({ _id: q.problemId })} title="Notes"><Icon name="note" size={18} /></button>
          </article>)}
        </div>
        <div className="official-submit"><span>{Object.keys(answers).length}/5 answered</span><button className="primary" onClick={submit} disabled={submitting}>{submitting ? "Submitting…" : "Submit Recall"}</button></div>
      </section>}

      {open && attempt?.submittedAt && <section className="recall-submitted">
        <div className="submitted-badge">✓</div><h2>Submitted.</h2><p>Your score is locked. Rating and ranking are revealed after the 24-hour window closes.</p><div className="submitted-meta"><span>{attempt.correct}/5 remembered</span><span>Closes {formatDateTime(status.test.closesAt)}</span></div>
      </section>}

      {closed && tab === "test" && <section className="recall-results">
        <div className="results-head"><div><span className="eyebrow">FINAL RESULTS</span><h2>Recall #{status.test.weekKey}</h2></div><span className="closed-badge">CLOSED</span></div>
        <div className="recall-results-summary">
          <b>{attempt?.ratingChange > 0 ? `+${attempt.ratingChange}` : (attempt?.ratingChange || 0)}</b>
          <span>{attempt?.rank ? `#${attempt.rank} · ${attempt.correct}/5 remembered` : "Results are ready"}</span>
        </div>
      </section>}
    </div>}

    {tab === "ranking" && <section className="ranking-pane-v11">
      <div className="ranking-head-v11"><div><span className="eyebrow">WEEKLY RANKING</span><h2>{leaderboardWeek ? `Recall #${leaderboardWeek}` : "Recall Ranking"}</h2></div><span className="ranking-status">{leaderboardWeek ? "FINAL" : "WAITING"}</span></div>
      {!leaderboardLoaded || !leaderboardWeek
        ? <div className="ranking-locked-v11"><div className="lock-mark">⌛</div><h3>Ranking is locked.</h3><p>It appears after Friday's 24-hour Recall window closes.</p></div>
        : leaderboard.length === 0
          ? <div className="recall-empty-results">No one has submitted this Recall yet.</div>
          : <>
            {starredUsers.length > 0 && <div className="starred-strip-v12">
              <div><span className="eyebrow">YOUR STARS</span><small>Private · only you can see this list</small></div>
              <div className="starred-users-v12">
                {starredUsers.map(u => <button key={u.id} onClick={() => { setProfileHandle(u.handle); setView("profile") }}>
                  <Icon name="star" size={13} /><span>@{u.handle}</span><b>{u.rating}</b>
                </button>)}
              </div>
            </div>}
            <div className="leaderboard-table">
              <div className="lb-head"><span>RANK</span><span>RECALLER</span><span>SCORE</span><span>RATING</span><span>CHANGE</span></div>
              {leaderboard.map(row => <div className={`lb-row ${row.isYou ? "you" : ""}`} key={`${row.rank}-${row.name}`}>
                <b>#{row.rank}</b><span>@{row.handle || row.name}{row.isYou ? " · you" : ""}</span>
                <span>{Number(row.score || 0).toFixed(2)}</span><span>{row.rating}</span>
                <strong className={row.ratingChange >= 0 ? "up" : "down"}>{row.ratingChange >= 0 ? "+" : ""}{row.ratingChange}</strong>
              </div>)}
            </div>
          </>
      }
    </section>}
    {open && <div className="recall-footer-note">Test closes {formatDateTime(status.test.closesAt)} · one official attempt per Friday.</div>}
  </div>;
}

function ProgressPage() {
  const [data, setData] = useState(null), [loading, setLoading] = useState(true);
  useEffect(() => { api.get("/recall/progress").then(({ data }) => setData(data)).catch(() => { }).finally(() => setLoading(false)) }, []);
  if (loading) return <div className="progress-page"><div className="empty"><div className="spinner" /></div></div>;
  if (!data) return <div className="progress-page"><div className="empty"><h2>Could not load your stats.</h2></div></div>;
  const stats = data.stats;
  const history = data.history || [];
  const max = Math.max(1500, ...history.map(x => x.rating), data.rating);
  const min = Math.min(800, ...history.map(x => x.rating), data.rating);
  const width = 760, height = 260, pad = 34;
  const pts = history.length ? history.map((x, i) => {
    const xPos = pad + (i / (Math.max(1, history.length - 1))) * (width - pad * 2);
    const y = height - pad - ((x.rating - min) / (Math.max(1, max - min))) * (height - pad * 2);
    return `${xPos},${y}`;
  }).join(" ") : "";
  return <div className="progress-page">
    <div className="progress-head"><div><span className="eyebrow">YOUR RECALL</span><h1>{data.level}</h1><p>{data.rating} rating · {data.tests} official test{data.tests === 1 ? "" : "s"} completed</p></div><div className="progress-current"><b>{data.rating}</b><span>RECALL</span></div></div>

    <section className="stats-strip">
      <div><b>{stats.recallRemembered}</b><span>Remembered</span></div><div><b>{stats.recallForgotten}</b><span>Forgotten</span></div><div><b>{stats.recallRate}%</b><span>Recall rate</span></div><div><b>{stats.longestRememberedDays}d</b><span>Longest recall</span></div><div><b>{stats.bookmarkedForgotten}</b><span>★ Forgotten</span></div>
    </section>

    <section className="rating-chart-section">
      <div className="section-title"><div><span className="eyebrow">RATING HISTORY</span><h2>How your Recall moved</h2></div><span>{history.length ? `${history.length} changes` : "No official tests yet"}</span></div>
      <div className="rating-chart">
        {history.length > 1 ? <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none"><defs><linearGradient id="recallLine" x1="0" x2="1"><stop offset="0%" stopColor="#6edcff" /><stop offset="50%" stopColor="#a8efc5" /><stop offset="100%" stopColor="#ffb6d5" /></linearGradient></defs><line x1={pad} x2={width - pad} y1={height - pad} y2={height - pad} stroke="#36383c" /><polyline points={pts} fill="none" stroke="url(#recallLine)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />{history.map((x, i) => { const xy = pts.split(" ")[i].split(","); return <circle key={i} cx={xy[0]} cy={xy[1]} r="4.5" fill={x.change >= 0 ? "#a8efc5" : "#ff8f9c"} stroke="#141517" strokeWidth="2" /> })}</svg> : <div className="chart-empty"><span>800</span><p>Your rating graph will grow after the first official Friday test.</p></div>}
      </div>
    </section>

    <section className="detail-grid">
      <div className="detail-section"><span className="eyebrow">ALL REVIEWS</span><h2>Retention</h2><div className="detail-table"><div><span>Total reviews</span><b>{stats.totalReviews}</b></div><div><span>Remembered</span><b>{stats.remembered}</b></div><div><span>Forgotten</span><b>{stats.forgotten}</b></div><div><span>Average age</span><b>{stats.averageAgeDays} days</b></div><div><span>Longest remembered</span><b>{stats.longestRememberedDays} days</b></div><div><span>Longest forgotten</span><b>{stats.longestForgottenDays} days</b></div></div></div>
      <div className="detail-section"><span className="eyebrow">OFFICIAL RECALL</span><h2>Friday tests</h2><div className="detail-table"><div><span>Tests completed</span><b>{data.tests}</b></div><div><span>Questions tested</span><b>{stats.recallReviews}</b></div><div><span>Remembered</span><b>{stats.recallRemembered}</b></div><div><span>Forgotten</span><b>{stats.recallForgotten}</b></div><div><span>Practice reviews</span><b>{stats.practiceReviews}</b></div><div><span>★ Important forgotten</span><b>{stats.bookmarkedForgotten}</b></div></div></div>
    </section>

    <section className="memory-log-section">
      <div className="section-title"><div><span className="eyebrow">MEMORY LOG</span><h2>What you forgot — and when</h2></div></div>
      <div className="memory-log-grid">
        <div className="forget-buckets">{(stats.forgottenBuckets || []).map(b => <div key={b.label}><span>{b.label}</span><b>{b.count}</b></div>)}</div>
        <div className="event-list">
          {(data.recentEvents || []).length === 0 ? <div className="event-empty">Your memory events will appear here after you start practicing.</div> :
            data.recentEvents.map((e, i) => <div className="event-row" key={`${e.date}-${i}`}><span className={`event-dot ${e.result}`}></span><div><b>{e.result === "remembered" ? "Remembered" : "Forgotten"}</b><small>{e.kind === "recall" ? "Official Recall" : "Practice"} · {e.ageDays} days old{e.bookmarked ? " · ★ important" : ""}</small></div><time>{formatDateTime(e.date)}</time></div>)}
        </div>
      </div>
    </section>

    <section className="rules-doc">
      <div className="doc-top"><span className="eyebrow">RECALL RULES</span><span className="doc-label">DOCUMENTATION</span></div>
      <h2>How Recall works</h2>
      <div className="doc-content">
        <h3>01 · Two modes</h3><p><b>Revision</b> is practice. You can open it anytime, take random questions, and nothing changes your Recall rating. <b>Recall</b> is the official weekly test.</p>
        <h3>02 · Friday test</h3><p>Every Friday a single official Recall test opens at 12:00 AM IST and remains open for 24 hours. You get one attempt. After the window closes, the ranking and rating changes are finalized.</p>
        <h3>03 · Five memory distances</h3><p>A is the youngest eligible problem, B/C/D move further back, and E is the oldest eligible problem. At 800 rating A needs at least 5 days of age. The requirement rises with rating: 10, 15, 20, 30, 45, 60 and finally 90 days.</p>
        <h3>04 · Remembering vs forgetting</h3><p>Remembering an older problem is stronger evidence of retention and earns more value. Forgetting a recently seen problem hurts more. At high ratings, successful recall gives smaller gains while forgetting becomes increasingly expensive.</p>
        <h3>05 · Bookmarks</h3><p>A bookmark never decides whether a problem can appear. It only marks a problem as important; forgetting an important bookmarked problem adds an extra penalty.</p>
        <h3>06 · Competitive rating</h3><p>Each Friday score is compared with what your current rating predicted. Strong over-performance earns rating from the under-performers in the same test. New users move conservatively so one lucky test cannot create a huge jump. The upper ceiling is 1500.</p>
        <h3>07 · Levels</h3><p>800–999 <b>Rookie</b> · 1000–1199 <b>Hunter</b> · 1200–1299 <b>Warrior</b> · 1300–1399 <b>Master</b> · 1400–1499 <b>Elite</b> · 1500 <b>Apex</b>.</p>
      </div>
    </section>
  </div>;
}


function RatingGraph({ history = [] }) {
  const points = history.length ? history : [{ rating: 800, date: new Date() }];
  const vals = points.map(x => Number(x.rating || 800));
  const min = Math.min(...vals, 800), max = Math.max(...vals, 800), span = Math.max(1, max - min);
  const width = 640, height = 210, padX = 18, padY = 20;
  const coords = points.map((p, i) => {
    const x = padX + (points.length === 1 ? 0 : (i / (points.length - 1)) * (width - padX * 2));
    const y = height - padY - ((Number(p.rating || 800) - min) / span) * (height - padY * 2);
    return [x, y];
  });
  const d = coords.map((p, i) => `${i ? "L" : "M"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  return <div className="rating-graph-v12">
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <defs><linearGradient id="ratingFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#ffd43b" stopOpacity=".25" /><stop offset="100%" stopColor="#ff3f3f" stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L ${coords[coords.length - 1][0]} ${height - padY} L ${coords[0][0]} ${height - padY} Z`} fill="url(#ratingFill)" />
      <path d={d} fill="none" stroke="#ffd43b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {coords.slice(-1).map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="5" fill="#ffd43b" stroke="#17120c" strokeWidth="3" />)}
    </svg>
    <div className="graph-axis"><span>{min}</span><span>{max}</span></div>
  </div>;
}

function ProfilePage({ handle, own = false, onBack, onStarChange }) {
  const [data, setData] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState(""), [privacy, setPrivacy] = useState(false), [starred, setStarred] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [added, setAdded] = useState({});
  async function load() {
    setLoading(true); setError("");
    try {
      const endpoint = own ? "/users/me/profile" : `/users/profile/${encodeURIComponent(handle)}`;
      const { data } = await api.get(endpoint);
      setData(data.profile); setPrivacy(Boolean(data.profile.publicProfile)); setStarred(Boolean(data.isStarred));
    } catch (e) { setError(e.response?.data?.message || "Could not load profile") }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [handle, own]);
  async function togglePrivacy() {
    setBusy(true); setMessage("");
    try { const { data } = await api.put("/users/me/privacy", { publicProfile: !privacy }); setPrivacy(Boolean(data.user.publicProfile)); setData(x => x ? { ...x, publicProfile: Boolean(data.user.publicProfile) } : x); setMessage(data.user.publicProfile ? "Profile is public" : "Profile is private") }
    catch (e) { setMessage(e.response?.data?.message || "Could not change privacy") }
    finally { setBusy(false) }
  }
  async function toggleStar() {
    setBusy(true);
    try { if (starred) await api.delete(`/users/${data.id}/star`); else await api.post(`/users/${data.id}/star`); setStarred(!starred) }
    catch (e) { setMessage(e.response?.data?.message || "Could not update star") }
    finally { setBusy(false) }
  }
  async function addProblem(p) {
    try { const { data: copy } = await api.post(`/users/profile/${encodeURIComponent(data.handle)}/problems/${p._id}/add`); setAdded(x => ({ ...x, [p._id]: true })); setMessage(`Added “${copy.title}” to your problems`) }
    catch (e) { setMessage(e.response?.data?.message || "Could not add problem") }
  }
  if (loading) return <div className="profile-loading"><div className="spinner" /></div>;
  if (error) return <div className="profile-error"><button className="back-profile" onClick={onBack}>← Back</button><h2>{error}</h2></div>;
  if (!data) return null;
  return <div className="profile-page-v12">
    <div className="profile-top-v12"><button className="back-profile" onClick={onBack}>← Problems</button><div className="profile-actions">
      {own ? <button className={`privacy-toggle ${privacy ? "public" : ""}`} onClick={togglePrivacy} disabled={busy}><span></span>{privacy ? "Public profile" : "Private profile"}</button> :
        <button className={`star-profile ${starred ? "starred" : ""}`} onClick={toggleStar} disabled={busy}><Icon name="star" size={15} />{starred ? "Starred" : "Star"}</button>}
    </div></div>
    <section className="profile-hero-v12"><RecallMascot level={data.level} size={68} /><div className="profile-identity-v12"><span className="eyebrow">{data.level.toUpperCase()}</span><h1>@{data.handle}</h1><p>{data.name}</p></div><div className="profile-rating-v12"><span>RECALL</span><strong>{data.rating}</strong></div></section>
    {own && <div className="privacy-note-v12">{privacy ? "Your profile is public. Other Recallers can see your rating, graph, rankings and problem library." : "Your profile is private. Other Recallers cannot view your profile or problems."}</div>}
    {!own && !data.publicProfile && <div className="privacy-note-v12">This Recaller is private. Recall rating, rating graph and previous Recall rankings are still visible; problem library is hidden.</div>}
    {message && <div className="profile-toast-v12">{message}</div>}
    <section className="profile-card-v12"><div className="profile-section-head"><div><span className="eyebrow">RATING HISTORY</span><h2>Recall rating</h2></div><b className="profile-current-rating">{data.rating}</b></div><RatingGraph history={data.history} /></section>
    <section className="profile-card-v12"><div className="profile-section-head"><div><span className="eyebrow">PREVIOUS RECALLS</span><h2>Rankings</h2></div></div>
      {data.rankings.length === 0 ? <div className="profile-empty-v12">No completed Recall tests yet.</div> : <div className="profile-ranking-list">{data.rankings.slice().reverse().map((r, i) => <div className="profile-ranking-row" key={`${r.weekKey}-${i}`}><span>#{r.rank || "—"}</span><div><b>Recall #{r.weekKey}</b><small>{r.correct}/5 remembered · {new Date(r.submittedAt).toLocaleDateString()}</small></div><strong className={r.ratingChange >= 0 ? "gain" : "loss"}>{r.ratingChange >= 0 ? "+" : ""}{r.ratingChange}</strong></div>)}</div>}
    </section>
    {data.publicProfile && <section className="profile-card-v12"><div className="profile-section-head"><div><span className="eyebrow">PUBLIC PROBLEMS</span><h2>Problem library</h2></div><span className="problem-count-v12">{data.problems.length}</span></div>
      {data.problems.length === 0 ? <div className="profile-empty-v12">No problems shared yet.</div> : <div className="public-problem-list">{data.problems.map(p => <div className="public-problem-row" key={p._id}><a href={p.url} target="_blank" rel="noreferrer"><PlatformIcon platform={p.platform} size="sm" /><strong>{p.title}</strong></a>{!own && <button onClick={() => addProblem(p)} disabled={added[p._id]}>{added[p._id] ? "Added" : "Add to my problems"}</button>}</div>)}</div>}
    </section>}
  </div>;
}


function StarredPage({ users = [], onOpen }) {
  return <section className="starred-page-v13">
    <div className="starred-page-head">
      <div><span className="eyebrow">YOUR STARS</span><h2>Starred Recallers</h2><p>People you have starred. Only you can see this list.</p></div>
      <span className="starred-count-v13">{users.length}</span>
    </div>
    {users.length === 0
      ? <div className="starred-empty-v13"><span>☆</span><h3>No starred Recallers yet</h3><p>Open someone's profile and tap Star to keep them here.</p></div>
      : <div className="starred-list-v13">
        {users.map(u => <button className="starred-row-v13" key={u.id} onClick={() => onOpen(u.handle)}>
          <RecallMascot level={u.level} size={42} />
          <div className="starred-person-v13"><strong>@{u.handle}</strong><small>{u.level}</small></div>
          <span className={`starred-rating-v13 rank-${String(u.level || "Rookie").toLowerCase()}`}>({u.rating})</span>
          <Icon name="chevron" size={15} />
        </button>)}
      </div>}
  </section>;
}

function App() {
  const [loggedIn, setLoggedIn] = useState(Boolean(localStorage.getItem("cp_token"))), [user, setUser] = useState(null), [problems, setProblems] = useState([]), [view, setView] = useState("all"), [search, setSearch] = useState(""), [showAdd, setShowAdd] = useState(false), [loading, setLoading] = useState(false), [notesProblem, setNotesProblem] = useState(null), [collapsed, setCollapsed] = useState(false), [recallRating, setRecallRating] = useState(800), [recallLevel, setRecallLevel] = useState("Rookie"), [userSearch, setUserSearch] = useState(""), [userResults, setUserResults] = useState([]), [userSearchOpen, setUserSearchOpen] = useState(false), [userSearching, setUserSearching] = useState(false), [profileHandle, setProfileHandle] = useState(null), [starredList, setStarredList] = useState([]);
  const userSearchRequest = useRef(0);
  useEffect(() => { const t = localStorage.getItem("cp_token"); if (!t) return; setToken(t); api.get("/auth/me").then(({ data }) => setUser(data.user)).catch(logout) }, []);
  useEffect(() => { if (loggedIn) { load(); loadStarred() } else { setStarredList([]) } }, [loggedIn]);
  async function load() { setLoading(true); try { const { data } = await api.get("/problems"); setProblems(data) } catch (e) { if (e.response?.status === 401) logout() } finally { setLoading(false) } }
  async function loadStarred() {
    try {
      const { data } = await api.get("/users/me/stars");
      setStarredList(data.users || []);
    } catch {
      setStarredList([]);
    }
  }
  async function refreshRating() { try { const { data } = await api.get("/recall/status"); setRecallRating(data.rating || 800); setRecallLevel(data.level || recallLevel(data.rating || 800)) } catch { } }
  useEffect(() => { if (loggedIn) refreshRating() }, [loggedIn, view]);
  function logout() { localStorage.removeItem("cp_token"); setToken(null); resetAccountState(); setUser(null); setLoggedIn(false) }
  async function bookmark(p) { try { const { data } = await api.post(`/problems/${p._id}/toggle-bookmark`); setProblems(xs => xs.map(x => x._id === data._id ? data : x)) } catch (e) { alert(e.response?.data?.message || "Could not update bookmark") } }
  async function practiceReview(p, result) { try { const { data } = await api.post("/recall/practice-review", { problemId: p._id, result }); setProblems(xs => xs.map(x => x._id === data._id ? data : x)); return data } catch (e) { alert(e.response?.data?.message || "Could not record practice"); throw e } }
  async function remove(p) { if (!confirm(`Delete “${p.title}”?`)) return; try { await api.delete(`/problems/${p._id}`); setProblems(xs => xs.filter(x => x._id !== p._id)) } catch (e) { alert("Could not delete problem") } }
  async function searchUsers(value) {
    const raw = value.replace(/\s/g, "").toLowerCase();
    const q = raw.replace(/^@/, "");
    setUserSearch(raw);
    const requestId = ++userSearchRequest.current;
    if (q.length < 2) { setUserResults([]); setUserSearchOpen(false); setUserSearching(false); return; }
    setUserSearching(true); setUserSearchOpen(true);
    try {
      const { data } = await api.get(`/users/search?handle=${encodeURIComponent(q)}`);
      if (requestId !== userSearchRequest.current) return;
      setUserResults(Array.isArray(data.users) ? data.users : []);
    } catch {
      if (requestId !== userSearchRequest.current) return;
      setUserResults([]);
    } finally {
      if (requestId === userSearchRequest.current) setUserSearching(false);
    }
  }
  function resetAccountState() {
    userSearchRequest.current++;
    setProblems([]);
    setView("all");
    setSearch("");
    setShowAdd(false);
    setLoading(false);
    setNotesProblem(null);
    setRecallRating(800);
    setRecallLevel("Rookie");
    setUserSearch("");
    setUserResults([]);
    setUserSearchOpen(false);
    setUserSearching(false);
    setProfileHandle(null);
  }
  function handleLogin(nextUser) {
    resetAccountState();
    setUser(nextUser);
    setLoggedIn(true);
  }
  const bookmarked = useMemo(() => problems.filter(p => p.bookmarked), [problems]);
  const filtered = useMemo(() => { let list = view === "bookmarked" ? bookmarked : view === "notes" ? problems.filter(p => p.notes || p.noteImages?.length) : problems; const q = search.trim().toLowerCase(); if (q) list = list.filter(p => `${p.title} ${p.notes}`.toLowerCase().includes(q)); return list }, [problems, view, search, bookmarked]);
  if (!loggedIn) return <AuthPage onLogin={handleLogin} />;

  const mascotLevels = { Rookie: "Rookie", Hunter: "Hunter", Warrior: "Warrior", Master: "Master", Elite: "Elite", Apex: "Apex" };
  return <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
    <aside className="sidebar">
      <div className="brand-row recall-brand">
        <div className="brand-mark recall-brand-mark"><RecallMascot level={recallLevel} size={28} /></div>
        <div className="brand-copy"><strong>Recall</strong></div>
      </div>
      <div className="handle-search-wrap">
        <span className="handle-search-label">FIND A RECALLER</span>
        <div className="handle-search"><Icon name="search" size={15} /><input value={userSearch} onChange={e => searchUsers(e.target.value)} placeholder="@handle" /></div>
        {userSearchOpen && <div className="handle-results">
          {userSearching ? <div className="handle-empty">Searching…</div> :
            userResults.length === 0 ? <div className="handle-empty">No Recaller found</div> :
              userResults.map(u => <button className="handle-result" key={u.id} onClick={() => { setProfileHandle(u.handle); setView("profile"); setUserSearchOpen(false); }}>
                <RecallMascot level={u.level} size={27} />
                <div><b>@{u.handle || "user"}</b><small>{u.level} · {u.rating}</small></div>
              </button>)}
        </div>}
      </div>
      <div className="side-label">LIBRARY</div>
      <nav>
        <button className={view === "all" ? "active" : ""} onClick={() => setView("all")}><Icon name="list" /> <span>Problems</span><b>{problems.length}</b></button>
        <button className={view === "bookmarked" ? "active" : ""} onClick={() => setView("bookmarked")}><Icon name="bookmark" /> <span>Bookmarked</span><b>{bookmarked.length}</b></button>
        <button className={view === "notes" ? "active" : ""} onClick={() => setView("notes")}><Icon name="note" /> <span>Notes</span></button>
      </nav>
      <div className="side-label">MEMORY</div>
      <nav>
        <button className={view === "revision" ? "active" : ""} onClick={() => setView("revision")}><span className="spark-icon">✦</span><span>Revision</span></button>
        <button className={view === "recall" ? "active" : ""} onClick={() => setView("recall")}><span className="side-recall-dot">R</span><span>Recall</span></button>
        <button className={view === "progress" ? "active" : ""} onClick={() => setView("progress")}><Icon name="chart" /> <span>Progress</span></button>
        <button className={view === "starred" ? "active" : ""} onClick={() => { setView("starred"); loadStarred() }}><Icon name="star" /> <span>Starred</span><b>{starredList.length}</b></button>
      </nav>
      <div className="sidebar-bottom">
        <button className={`user-mini rank-${recallLevel.toLowerCase()}`} onClick={() => { setProfileHandle(user?.handle); setView("profile") }} title="Open my profile">
          <RecallMascot level={recallLevel} size={33} />
          <div className="brand-copy">
            <strong>@{user?.handle || "coder"}</strong>
            <div className="user-level-row"><small>{recallLevel}</small><span className="user-rating-inline">({recallRating})</span></div>
          </div>
        </button>
        <button type="button" className="logout" onClick={logout}>Log out</button>
      </div>
    </aside>
    <button className="sidebar-toggle" onClick={() => setCollapsed(v => !v)} title={collapsed ? "Show sidebar" : "Hide sidebar"}><Icon name="chevron" size={18} /></button>
    <main className="main"><div className="content">
      <div className="identity-title"><RecallMascot level={recallLevel} size={30} /><span>{recallLevel}</span></div>
      {view === "profile" ? <ProfilePage handle={profileHandle || user?.handle} own={String(profileHandle || "").toLowerCase() === String(user?.handle || "").toLowerCase()} onBack={() => setView("all")} onStarChange={(person, starred) => {
        setStarredList(list => {
          if (starred) {
            const item = { id: person.id, name: person.name, handle: person.handle, rating: person.rating ?? 800, level: person.level || "Rookie", publicProfile: Boolean(person.publicProfile) };
            return list.some(x => String(x.id) === String(item.id)) ? list : list.concat(item);
          }
          return list.filter(x => String(x.id) !== String(person.id));
        });
      }} /> :
        view === "revision" ? <RevisionPage problems={problems} onPracticeReview={practiceReview} onOpenNotes={setNotesProblem} /> :
          view === "recall" ? <RecallPage onRatingUpdate={(r, l) => { setRecallRating(r); setRecallLevel(l) }} onOpenNotes={async p => { const full = problems.find(x => String(x._id) === String(p._id)); if (full) { setNotesProblem(full); return; } try { const { data } = await api.get("/problems"); const found = data.find(x => String(x._id) === String(p._id)); if (found) setNotesProblem(found); } catch { } }} /> :
            view === "progress" ? <ProgressPage /> :
              view === "starred" ? <StarredPage users={starredList} onOpen={(h) => { setProfileHandle(h); setView("profile") }} /> :
                <>
                  <div className="library-tools"><div className="library-tabs"><button className={view === "all" ? "active" : ""} onClick={() => setView("all")}>All</button><button className={view === "bookmarked" ? "active" : ""} onClick={() => setView("bookmarked")}>Bookmarked</button><button className={view === "notes" ? "active" : ""} onClick={() => setView("notes")}>Notes</button></div><div className="tools-right"><div className="searchbox"><Icon name="search" size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search problems…" /></div><button className="primary add-btn" onClick={() => setShowAdd(true)}><Icon name="plus" size={17} /> Add problem</button></div></div>
                  {loading ? <div className="empty"><div className="spinner" /></div> : filtered.length === 0 ? <div className="empty"><div className="empty-mascot">✦</div><h2>No problems here yet.</h2><p>Add a problem and keep only the ones worth remembering.</p><button className="primary" onClick={() => setShowAdd(true)}>Add problem</button></div> : <div className="problem-table"><div className="table-head"><span>PROBLEM</span><span>NOTES</span><span>REVISIT</span><span>OPEN</span><span></span></div>{filtered.map(p => <ProblemRow key={p._id} p={p} onBookmark={bookmark} onNotes={setNotesProblem} onDelete={remove} />)}</div>}
                </>}
    </div></main>
    {showAdd && <AddProblem onClose={() => setShowAdd(false)} onSaved={p => { setProblems(xs => [p, ...xs]); setShowAdd(false) }} />}
    {notesProblem && <NotesModal problem={notesProblem} onClose={() => setNotesProblem(null)} onSaved={p => { setProblems(xs => xs.map(x => x._id === p._id ? p : x)); setNotesProblem(null) }} />}
  </div>;
}

export default App;
