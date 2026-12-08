import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity, CalendarDays, Check, ChevronLeft, ChevronRight, Dumbbell,
  Flame, Footprints, Moon, Plus, RotateCcw, Settings2, Target,
  TrendingUp, Trophy, Upload, Download, LogIn, LogOut,
  Droplets, Salad, BookOpen, Camera, Brain, Minus, ListChecks, Eye
} from "lucide-react";
import "./styles.css";

const START = "2026-12-07";
const TOTAL_DAYS = 75;
const ACTIVITIES = ["Chest", "Back", "Biceps", "Triceps", "Shoulders", "Legs", "Upper Body", "Lower Body", "Core / Abs", "Cardio", "Full Body", "Active Recovery", "Rest", "Other"];
const KEY = "fitness75-dashboard-v1";
const SESSION_KEY = "glowup-arc-user";
const APP_NAME = "The Glow up Arc";
const DEFAULT_NAMES = ["FlyingThunderGod", "Dyu's glow up arc"];
// Usernames allowed to sign in, mapped to the participant they track.
const USERS = { sasidhar: 0, dyuthi: 1 };

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const parseISO = (s) => { const [y,m,d] = s.split("-").map(Number); return new Date(y,m-1,d); };
const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate()+n); return iso(d); };
const dayIndex = (s) => Math.round((parseISO(s)-parseISO(START))/86400000);
const fmt = (s, opts={ day:"numeric", month:"short", year:"numeric" }) => parseISO(s).toLocaleDateString("en-IN", opts);
// Daily habits tracked alongside the workout. "number" habits are met when value >= target.
const HABITS = [
  { key: "water", label: "Water", type: "number", unit: "L", target: 2, step: 0.25, icon: Droplets },
  { key: "diet", label: "Clean eating", hint: "No cheat meals or junk food", type: "check", icon: Salad },
  { key: "reading", label: "Reading", type: "number", unit: "pages", target: 10, step: 1, icon: BookOpen },
  { key: "sleep", label: "Sleep", type: "number", unit: "hrs", target: 7, step: 0.5, icon: Moon },
  { key: "steps", label: "Steps", type: "number", unit: "steps", target: 8000, step: 500, icon: Footprints },
  { key: "photo", label: "Progress photo", hint: "Snap today's progress picture", type: "check", icon: Camera, optional: true },
  { key: "meditation", label: "Meditation", type: "number", unit: "min", target: 10, step: 5, icon: Brain, optional: true },
];
const emptyHabits = () => Object.fromEntries(HABITS.map(h => [h.key, h.type === "check" ? false : ""]));
const emptyRecord = () => ({ activities: [], notes: "", habits: emptyHabits() });
const normalize = (r) => ({ ...emptyRecord(), ...r, habits: { ...emptyHabits(), ...(r?.habits || {}) } });
const habitMet = (h, value) => h.type === "check" ? !!value : value !== "" && Number(value) >= h.target;
const workoutMet = (r) => r.activities.length > 0;
// Number of daily goals met: the workout plus every habit.
// Optional habits are tracked but don't count toward completing the day.
const REQUIRED_HABITS = HABITS.filter(h => !h.optional);
const goalsMet = (r) => (workoutMet(r) ? 1 : 0) + REQUIRED_HABITS.filter(h => habitMet(h, r.habits[h.key])).length;
const TOTAL_GOALS = REQUIRED_HABITS.length + 1;
const isComplete = (r) => goalsMet(r) === TOTAL_GOALS;
const hasEntry = (r) => r.activities.length > 0 || r.notes.trim() !== "" || HABITS.some(h => h.type === "check" ? r.habits[h.key] : r.habits[h.key] !== "");
const makeInitial = () => ({
  names: [...DEFAULT_NAMES],
  records: [{}, {}],
  weights: [{}, {}],
  createdAt: new Date().toISOString()
});
const getRecord = (data, person, day) => normalize(data.records[person][day]);
const putRecord = (data, person, day, record) => {
  const next = structuredClone(data);
  next.records[person][day] = record;
  return next;
};
const isRest = (record) => record.activities.includes("Rest");
const workoutCount = (record) => record.activities.filter(a => !["Rest","Active Recovery"].includes(a)).length;

// Replace the old placeholder names ("Person 1"/"Person 2") from earlier saves with the new defaults.
const withDefaultNames = (d) => ({
  ...d,
  names: DEFAULT_NAMES.map((n, i) => {
    const saved = d.names?.[i]?.trim();
    return !saved || saved === `Person ${i+1}` ? n : saved;
  })
});

function Root() {
  const [user, setUser] = useState(() => {
    const saved = sessionStorage.getItem(SESSION_KEY);
    return saved in USERS ? saved : null;
  });
  const login = (name) => { sessionStorage.setItem(SESSION_KEY, name); setUser(name); };
  const logout = () => { sessionStorage.removeItem(SESSION_KEY); setUser(null); };
  return user ? <App user={user} onLogout={logout}/> : <Login onLogin={login}/>;
}

function Login({onLogin}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const submit = (e) => {
    e.preventDefault();
    const u = name.trim().toLowerCase();
    if (u in USERS) onLogin(u);
    else setError("This username doesn't have access.");
  };
  return <div className="login-shell">
    <form className="login-card" onSubmit={submit}>
      <div className="brand-icon login-icon"><Dumbbell size={24}/></div>
      <div className="eyebrow">75-DAY CHALLENGE</div>
      <h1>{APP_NAME}</h1>
      <p>Enter your username to continue.</p>
      <input autoFocus value={name} onChange={e=>{setName(e.target.value); setError("");}} placeholder="Username" autoComplete="username" aria-label="Username"/>
      {error && <div className="login-error">{error}</div>}
      <button className="primary-btn" type="submit"><LogIn size={16}/> Log in</button>
    </form>
  </div>;
}

// --- Shared storage (see api/data.js). Each user saves only their own participant's slice. ---
const API = "/api/data";
const POLL_MS = 20000;
const sliceOf = (d, p) => ({ name: d.names[p], records: d.records[p], weights: d.weights[p] });
const withSlice = (d, p, s) => {
  const n = structuredClone(d);
  if (s.name?.trim()) n.names[p] = s.name;
  n.records[p] = s.records || {};
  n.weights[p] = s.weights || {};
  return n;
};
const hasData = (s) => Object.keys(s.records || {}).length > 0 || Object.keys(s.weights || {}).length > 0;
async function fetchPeople() {
  const res = await fetch(API, { cache: "no-store" });
  if (!res.ok) throw new Error(`Load failed (${res.status})`);
  const body = await res.json();
  if (!Array.isArray(body.people)) throw new Error("Unexpected response");
  return body.people;
}

function App({user, onLogout}) {
  const me = USERS[user];
  const [data, setData] = useState(() => {
    try { return withDefaultNames({ ...makeInitial(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }); }
    catch { return makeInitial(); }
  });
  const [selectedDay, setSelectedDay] = useState(0);
  const [person, setPerson] = useState(me);
  const [tab, setTab] = useState("overview");
  const [toast, setToast] = useState("");
  // loading → synced / saving / offline (API unreachable: data stays on this device) / error (save failed)
  const [sync, setSync] = useState("loading");
  const loaded = useRef(false);
  const lastSaved = useRef(null);
  const [retry, setRetry] = useState(0);
  const importRef = useRef(null);
  const readOnly = person !== me;

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(data)); }, [data]);

  // Load shared data. Shared data wins; if the server has nothing for me yet, keep (and upload) what this
  // browser has. Later refreshes always take my partner's latest, and take mine too (e.g. logged on another
  // device) unless I have edits here that haven't been saved yet.
  // Runs on start, every POLL_MS, and when the tab regains focus (which also retries after being offline).
  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      if (document.hidden) return;
      fetchPeople().then(people => {
        if (cancelled) return;
        if (loaded.current) {
          setData(d => {
            let n = people.reduce((acc, s, p) => (p !== me && s ? withSlice(acc, p, s) : acc), d);
            if (people[me] && JSON.stringify(sliceOf(d, me)) === lastSaved.current) {
              n = withSlice(n, me, people[me]);
              lastSaved.current = JSON.stringify(sliceOf(n, me));
            }
            return n;
          });
          return;
        }
        setData(d => {
          let n = d;
          people.forEach((s, p) => { if (s && (p !== me || hasData(s) || !hasData(sliceOf(d, p)))) n = withSlice(n, p, s); });
          if (people[me] && (hasData(people[me]) || !hasData(sliceOf(d, me)))) lastSaved.current = JSON.stringify(sliceOf(n, me));
          return n;
        });
        loaded.current = true;
        setSync("synced");
      }).catch(() => { if (!cancelled && !loaded.current) setSync("offline"); });
    };
    refresh();
    const id = setInterval(refresh, POLL_MS);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { cancelled = true; clearInterval(id); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [me]);

  // Save my slice shortly after it changes.
  useEffect(() => {
    if (!loaded.current) return;
    const body = JSON.stringify(sliceOf(data, me));
    if (body === lastSaved.current) return;
    setSync("saving");
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${API}?user=${encodeURIComponent(user)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body });
        if (!res.ok) throw new Error();
        lastSaved.current = body;
        setSync("synced");
      } catch { setSync("error"); }
    }, 700);
    return () => clearTimeout(t);
  }, [data, me, user, retry]);
  // Retry a failed save after a short wait.
  useEffect(() => {
    if (sync !== "error") return;
    const t = setTimeout(() => setRetry(r => r + 1), 10000);
    return () => clearTimeout(t);
  }, [sync]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const selectedDate = addDays(START, selectedDay);
  const todayIndex = Math.min(TOTAL_DAYS - 1, Math.max(0, dayIndex(iso(new Date()))));
  const stats = useMemo(() => data.records.map((records) => {
    const entries = Object.entries(records)
      .map(([k,r]) => [k, normalize(r)])
      .filter(([k]) => { const i = dayIndex(k); return i >= 0 && i < TOTAL_DAYS; });
    const completed = entries.filter(([,r]) => isComplete(r)).length;
    const workoutDays = entries.filter(([,r]) => workoutCount(r) > 0).length;
    const restDays = entries.filter(([,r]) => isRest(r)).length;
    const progress = Math.round(completed / TOTAL_DAYS * 100);
    const weekly = Array.from({length:11}, (_,w) => {
      const from = w*7, to = Math.min(from+7,TOTAL_DAYS);
      return entries.filter(([k,r]) => { const i=dayIndex(k); return i>=from && i<to && isComplete(r); }).length;
    });
    // Consecutive complete days ending today (or yesterday, if today isn't finished yet).
    const today = dayIndex(iso(new Date()));
    const done = (i) => isComplete(normalize(records[addDays(START,i)]));
    let streak = 0, i = Math.min(today, TOTAL_DAYS-1);
    if (i >= 0 && !done(i)) i--;
    while (i >= 0 && done(i)) { streak++; i--; }
    const habitDays = Object.fromEntries(HABITS.map(h => [h.key, entries.filter(([,r]) => habitMet(h, r.habits[h.key])).length]));
    const sum = (key) => entries.reduce((s,[,r]) => s + (Number(r.habits[key]) || 0), 0);
    const sleepDays = entries.filter(([,r]) => r.habits.sleep !== "").length;
    const totals = { water: sum("water"), reading: sum("reading"), steps: sum("steps"), avgSleep: sleepDays ? sum("sleep")/sleepDays : null };
    return { completed, workoutDays, restDays, progress, weekly, streak, habitDays, totals };
  }), [data]);

  const updateRecord = (p, day, patch) => {
    const key = addDays(START, day);
    const old = getRecord(data,p,key);
    setData(putRecord(data,p,key,{...old,...patch}));
  };
  const toggleActivity = (p, day, activity) => {
    const key = addDays(START, day);
    const old = getRecord(data,p,key);
    let next = old.activities.includes(activity) ? old.activities.filter(a => a !== activity) : [...old.activities, activity];
    if (activity === "Rest") next = next.filter(a => a === "Rest");
    else if (activity !== "Active Recovery") next = next.filter(a => a !== "Rest");
    updateRecord(p,day,{activities:next});
  };
  const setHabit = (p, day, key, value) => {
    const old = getRecord(data,p,addDays(START,day));
    updateRecord(p,day,{habits:{...old.habits,[key]:value}});
  };
  const rename = (p, name) => setData(d => { const n=structuredClone(d); n.names[p]=name; return n; });
  const setWeight = (p, day, value) => setData(d => { const n=structuredClone(d); n.weights[p][addDays(START,day)] = value; return n; });
  const exportData = () => {
    const blob = new Blob([JSON.stringify(data,null,2)], {type:"application/json"});
    const url = URL.createObjectURL(blob); const a=document.createElement("a");
    a.href=url; a.download="glow-up-arc-backup.json"; a.click(); URL.revokeObjectURL(url);
    setToast("Backup exported");
  };
  const importData = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      // Only your own participant's data is restored; your partner's comes from the shared store.
      try { const parsed=JSON.parse(reader.result); if (!parsed.records?.[me] || !parsed.names) throw new Error(); setData(d => withSlice(d, me, sliceOf(parsed, me))); setToast("Backup imported"); }
      catch { setToast("That backup file is not valid"); }
    };
    reader.readAsText(file);
  };
  const reset = () => {
    if (confirm(`Reset all of ${data.names[me]}'s challenge data? This can't be undone, so export a backup first if needed.`)) {
      setData(d => withSlice(d, me, { name: d.names[me], records: {}, weights: {} })); setSelectedDay(0); setToast("Your challenge data was reset");
    }
  };
  const syncLabel = { loading: "Connecting…", synced: "Synced", saving: "Saving…", offline: "Offline: saved on this device only", error: "Couldn't save, retrying…" }[sync];

  const selectedRecord = getRecord(data,person,selectedDate);
  const week = Math.floor(selectedDay/7)+1;
  const weekStart = Math.floor(selectedDay/7)*7;
  const weekDays = Array.from({length:Math.min(7,TOTAL_DAYS-weekStart)},(_,i)=>weekStart+i);

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><Dumbbell size={21}/></div><div><b>THE GLOW UP ARC</b><span>75 DAY CHALLENGE</span></div></div>
      <div className="side-label">WORKSPACE</div>
      <button className={`nav-item ${tab==="overview"?"active":""}`} onClick={()=>setTab("overview")}><Activity size={18}/> Overview</button>
      <button className={`nav-item ${tab==="tracker"?"active":""}`} onClick={()=>setTab("tracker")}><CalendarDays size={18}/> Daily tracker</button>
      <button className={`nav-item ${tab==="progress"?"active":""}`} onClick={()=>setTab("progress")}><TrendingUp size={18}/> Progress</button>
      <div className="sidebar-bottom">
        <div className="side-label">CHALLENGE DATES</div>
        <div className="date-mini"><CalendarDays size={16}/><span>07 Dec 2026</span></div>
        <div className="date-mini"><Target size={16}/><span>19 Feb 2027</span></div>
        <div className="side-foot">Your consistency. Your progress.</div>
      </div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div><div className="eyebrow">75-DAY TRANSFORMATION</div><h1>{tab==="overview"?"Challenge overview":tab==="tracker"?"Daily tracker":"Progress & consistency"}</h1></div>
        <div className="top-actions">
          <button className="icon-button" title="Export backup" onClick={exportData}><Download size={17}/></button>
          <button className="icon-button" title="Import backup" onClick={()=>importRef.current?.click()}><Upload size={17}/></button>
          <input ref={importRef} type="file" accept="application/json" hidden onChange={e=>importData(e.target.files?.[0])}/>
          <div className="avatar" title={`Logged in as ${user}`}>{user[0].toUpperCase()}</div>
          <button className="icon-button" title="Log out" onClick={onLogout}><LogOut size={17}/></button>
        </div>
      </header>

      <section className="welcome-row">
        <div><div className="eyebrow">YOUR CHALLENGE WINDOW</div><div className="welcome-title">Small steps. <span>Big change.</span></div><p>Track workouts, habits and consistency for two people.</p></div>
        <div className="date-pill"><CalendarDays size={17}/>{fmt(START)} — {fmt(addDays(START,74))}</div>
      </section>

      <div className="person-switch">
        {data.names.map((name,p)=><button key={p} className={`person-tab ${person===p?"selected":""}`} onClick={()=>setPerson(p)}><span className={`person-dot dot-${p}`}></span>{name || DEFAULT_NAMES[p]}{p===me && <small className="you-tag">you</small>}</button>)}
        {readOnly
          ? <span className="view-only-tag"><Eye size={14}/> Viewing only</span>
          : <button className="edit-name" onClick={()=>{const n=prompt("Enter participant name",data.names[me]); if(n?.trim()) rename(me,n.trim());}}><Settings2 size={15}/> Edit name</button>}
      </div>

      {tab==="overview" && <Overview data={data} stats={stats} selectedDay={selectedDay} setSelectedDay={setSelectedDay} setTab={setTab} person={person} readOnly={readOnly}/>}
      {tab==="tracker" && <Tracker person={person} data={data} selectedDay={selectedDay} setSelectedDay={setSelectedDay} updateRecord={updateRecord} toggleActivity={toggleActivity} setHabit={setHabit} readOnly={readOnly} selectedDate={selectedDate} selectedRecord={selectedRecord} week={week} weekDays={weekDays} setWeight={setWeight}/>}
      {tab==="progress" && <Progress data={data} stats={stats} person={person}/>}

      <footer className="footer"><span>{APP_NAME.toUpperCase()}</span><span className={`sync-status sync-${sync}`}><i></i>{syncLabel}</span><button onClick={reset}><RotateCcw size={13}/> Reset data</button></footer>
    </main>
    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>;
}

function Overview({data,stats,selectedDay,setSelectedDay,setTab,person,readOnly}) {
  const s=stats[person];
  const bars=s.weekly;
  const max=Math.max(7,...bars);
  const daysSoFar=Math.min(TOTAL_DAYS,Math.max(1,dayIndex(iso(new Date()))+1));
  const rows=[{key:"workout",label:"Workout",icon:Dumbbell,days:s.workoutDays+s.restDays},...HABITS.map(h=>({key:h.key,label:h.label,icon:h.icon,days:s.habitDays[h.key]}))];
  return <div className="content">
    <div className="section-heading"><div><h2>At a glance</h2><p>Your challenge snapshot for {data.names[person]}</p></div><button className="primary-btn" onClick={()=>setTab("tracker")}><Plus size={16}/> {readOnly?"View daily log":"Log today"}</button></div>
    <div className="stats-grid">
      <Stat icon={<Trophy/>} label="Challenge progress" value={`${s.progress}%`} sub={`${s.completed} of 75 days fully complete`} tone="purple"/>
      <Stat icon={<Flame/>} label="Current streak" value={`${s.streak} ${s.streak===1?"day":"days"}`} sub="Consecutive days with every goal met" tone="orange"/>
      <Stat icon={<Dumbbell/>} label="Workout days" value={s.workoutDays} sub="Days with training logged" tone="blue"/>
      <Stat icon={<Moon/>} label="Rest days" value={s.restDays} sub="Recovery days recorded" tone="green"/>
    </div>
    <div className="two-col">
      <div className="panel chart-panel">
        <div className="panel-head"><div><h3>Weekly consistency</h3><p>Fully complete days per challenge week</p></div><span className="soft-tag">11 weeks</span></div>
        <div className="bar-chart">{bars.map((v,i)=><div className="bar-col" key={i}><div className="bar-track"><div className="bar-fill" style={{height:`${Math.max(v?8:2,v/max*100)}%`}} title={`${v} days`}></div></div><span>W{i+1}</span></div>)}</div>
        <div className="chart-legend"><span><i></i> Complete days</span><span>Goal: all {TOTAL_GOALS} goals, every day</span></div>
      </div>
      <div className="panel focus-panel">
        <div className="panel-head"><div><h3>Habit consistency</h3><p>Days each goal was met</p></div><ListChecks size={18} className="muted-icon"/></div>
        {rows.map(({key,label,icon:Icon,days})=><div className="habit-stat" key={key}>
          <Icon size={14}/><span>{label}</span>
          <div className="habit-bar"><div style={{width:`${Math.min(100,days/daysSoFar*100)}%`}}></div></div>
          <b>{days}</b>
        </div>)}
      </div>
    </div>
    <div className="panel calendar-panel">
      <div className="panel-head"><div><h3>Challenge calendar</h3><p>Choose a day to log or review it</p></div><button className="text-btn" onClick={()=>setTab("tracker")}>Open tracker <ChevronRight size={15}/></button></div>
      <div className="calendar-grid">{Array.from({length:TOTAL_DAYS},(_,i)=>{
        const d=addDays(START,i), r=getRecord(data,person,d), status=isComplete(r)?"logged":hasEntry(r)?"partial":"";
        return <button key={i} className={`day-cell ${status} ${i===selectedDay?"current":""}`} onClick={()=>{setSelectedDay(i);setTab("tracker")}} title={`${fmt(d)} · ${goalsMet(r)}/${TOTAL_GOALS} goals`}><small>{i+1}</small><b>{parseInt(d.slice(-2),10)}</b></button>
      })}</div>
      <div className="calendar-legend"><span><i className="legend-logged"></i> All goals met</span><span><i className="legend-partial"></i> In progress</span><span><i className="legend-empty"></i> Not started</span></div>
    </div>
  </div>;
}

function Stat({icon,label,value,sub,tone}) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-sub">{sub}</div></div>;
}

function HabitControl({habit,value,onChange}) {
  if (habit.type==="check") return <button className={`habit-toggle ${value?"on":""}`} onClick={()=>onChange(!value)}>{value?<><Check size={14}/> Done</>:"Mark done"}</button>;
  const n=Number(value)||0;
  const bump=(dir)=>onChange(Math.max(0,Math.round((n+dir*habit.step)*100)/100));
  return <div className="stepper">
    <button onClick={()=>bump(-1)} aria-label={`Less ${habit.label}`}><Minus size={14}/></button>
    <input type="number" min="0" step={habit.step} value={value} placeholder="0" onChange={e=>onChange(e.target.value)} aria-label={habit.label}/>
    <button onClick={()=>bump(1)} aria-label={`More ${habit.label}`}><Plus size={14}/></button>
  </div>;
}

function Tracker({person,data,selectedDay,setSelectedDay,updateRecord,toggleActivity,setHabit,readOnly,selectedDate,selectedRecord,week,weekDays,setWeight}) {
  const r=selectedRecord, met=goalsMet(r), complete=met===TOTAL_GOALS;
  const goals=[{label:"Workout",ok:workoutMet(r)},...HABITS.map(h=>({label:h.optional?`${h.label} (optional)`:h.label,ok:habitMet(h,r.habits[h.key])}))];
  return <div className="content">
    <div className="tracker-top">
      <div><div className="eyebrow">WEEK {week} · DAY {selectedDay+1} OF 75</div><h2>{fmt(selectedDate,{weekday:"long",day:"numeric",month:"long"})}</h2><p>{readOnly?"A day is complete once every required goal is met.":"Hit every goal below and the day is marked complete automatically."}</p></div>
      <div className="day-arrows"><button className="icon-button" disabled={selectedDay===0} onClick={()=>setSelectedDay(v=>Math.max(0,v-1))}><ChevronLeft/></button><button className="icon-button" disabled={selectedDay===74} onClick={()=>setSelectedDay(v=>Math.min(74,v+1))}><ChevronRight/></button></div>
    </div>
    <div className="panel week-strip">
      {weekDays.map(i=><button key={i} className={`week-day ${i===selectedDay?"active":""} ${isComplete(getRecord(data,person,addDays(START,i)))?"has-log":""}`} onClick={()=>setSelectedDay(i)}><span>{parseISO(addDays(START,i)).toLocaleDateString("en-IN",{weekday:"short"})}</span><b>{parseISO(addDays(START,i)).getDate()}</b><i></i></button>)}
    </div>
    {readOnly && <div className="read-only-note"><Eye size={15}/> You're viewing {data.names[person]}'s log. Only they can change it.</div>}
    <div className={`tracker-layout ${readOnly?"read-only":""}`} inert={readOnly ? "" : undefined}>
      <div className="left-stack">
        <div className="panel activity-panel">
          <div className="panel-head"><div><h3>Workout</h3><p>Select every activity you did. Rest and active recovery count too.</p></div><span className="soft-tag">{r.activities.length} selected</span></div>
          <div className="activity-grid">{ACTIVITIES.map(a=>{
            const checked=r.activities.includes(a);
            return <button key={a} className={`activity-option ${checked?"checked":""} ${a==="Rest"?"rest-option":""}`} onClick={()=>toggleActivity(person,selectedDay,a)}>
              <span className="check-square">{checked?<Check size={15}/>:null}</span><span>{a}</span>
            </button>;
          })}</div>
          <div className="field-label">NOTES</div>
          <textarea value={r.notes} onChange={e=>updateRecord(person,selectedDay,{notes:e.target.value})} placeholder="Add sets, reps, duration, how you felt..." rows="3"/>
        </div>
        <div className="panel habits-panel">
          <div className="panel-head"><div><h3>Daily habits</h3><p>Log each habit for the day</p></div><span className="soft-tag">{REQUIRED_HABITS.filter(h=>habitMet(h,r.habits[h.key])).length} of {REQUIRED_HABITS.length} required met</span></div>
          {HABITS.map(h=>{
            const Icon=h.icon, ok=habitMet(h,r.habits[h.key]);
            return <div className={`habit-row ${ok?"met":""}`} key={h.key}>
              <div className="habit-icon"><Icon size={17}/></div>
              <div className="habit-text"><b>{h.label}{h.optional&&<em className="optional-tag">Optional</em>}</b><span>{h.type==="check"?h.hint:`Goal: ${h.target.toLocaleString("en-IN")} ${h.unit}`}</span></div>
              <HabitControl habit={h} value={r.habits[h.key]} onChange={v=>setHabit(person,selectedDay,h.key,v)}/>
            </div>;
          })}
        </div>
      </div>
      <div className="right-stack">
        <div className="panel summary-panel">
          <h3>Day summary</h3>
          <div className="summary-number">{met}<small> of {TOTAL_GOALS} goals met</small></div>
          <div className="goal-progress"><div style={{width:`${met/TOTAL_GOALS*100}%`}}></div></div>
          <div className="goal-list">{goals.map(g=><span key={g.label} className={g.ok?"ok":""}>{g.ok?<Check size={12}/>:<i></i>}{g.label}</span>)}</div>
          <div className="summary-status"><span className={complete?"status-dot green-dot":"status-dot"}></span>{complete?"Day complete":`${TOTAL_GOALS-met} to go`}</div>
        </div>
        <div className="panel weight-panel"><h3>Weight check-in</h3><p>Optional morning weight</p><div className="weight-input"><input type="number" min="0" step="0.1" placeholder="e.g. 85.0" value={data.weights[person][selectedDate]||""} onChange={e=>setWeight(person,selectedDay,e.target.value)}/><span>kg</span></div></div>
      </div>
    </div>
  </div>;
}

function Progress({data,stats,person}) {
  const s=stats[person], t=s.totals;
  const entries=Object.entries(data.weights[person]).filter(([,v])=>v!=="").sort(([a],[b])=>a.localeCompare(b));
  const first=entries.length?Number(entries[0][1]):null, latest=entries.length?Number(entries[entries.length-1][1]):null;
  return <div className="content">
    <div className="section-heading"><div><h2>Your progress</h2><p>Consistency, habit totals and weight check-ins for {data.names[person]}</p></div></div>
    <div className="stats-grid">
      <Stat icon={<Target/>} label="Days complete" value={s.completed} sub="Every goal met, out of 75" tone="purple"/>
      <Stat icon={<Flame/>} label="Current streak" value={`${s.streak} ${s.streak===1?"day":"days"}`} sub="Consecutive complete days" tone="orange"/>
      <Stat icon={<Moon/>} label="Average sleep" value={t.avgSleep===null?"—":`${t.avgSleep.toFixed(1)} hrs`} sub="Across nights logged" tone="blue"/>
      <Stat icon={<TrendingUp/>} label="Weight change" value={first!==null&&latest!==null?`${(latest-first)>0?"+":""}${(latest-first).toFixed(1)} kg`:"—"} sub={`${entries.length} weigh-ins`} tone="green"/>
    </div>
    <div className="stats-grid">
      <Stat icon={<Droplets/>} label="Water" value={`${+t.water.toFixed(2)} L`} sub="Total logged" tone="blue"/>
      <Stat icon={<BookOpen/>} label="Pages read" value={t.reading.toLocaleString("en-IN")} sub="Total logged" tone="purple"/>
      <Stat icon={<Footprints/>} label="Steps" value={t.steps.toLocaleString("en-IN")} sub="Total logged" tone="orange"/>
      <Stat icon={<Dumbbell/>} label="Workout days" value={s.workoutDays} sub="Training recorded" tone="green"/>
    </div>
    <div className="panel progress-panel"><div className="panel-head"><div><h3>Weight log</h3><p>Enter weight in the daily tracker to build this history</p></div></div>
      {entries.length?<div className="weight-table"><div className="weight-row weight-head"><span>Date</span><span>Weight</span><span>Change from first</span></div>{entries.map(([d,v])=><div className="weight-row" key={d}><span>{fmt(d)}</span><b>{Number(v).toFixed(1)} kg</b><span>{(Number(v)-first)>0?"+":""}{(Number(v)-first).toFixed(1)} kg</span></div>)}</div>:<div className="empty-state"><TrendingUp size={30}/><b>No weigh-ins yet</b><span>Open Daily tracker and add your morning weight.</span></div>}
    </div>
  </div>;
}

createRoot(document.getElementById("root")).render(<Root/>);
