import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity, CalendarDays, Check, ChevronLeft, ChevronRight, Dumbbell,
  Flame, Footprints, Moon, Plus, RotateCcw, Save, Settings2, Target,
  TrendingUp, Trophy, Upload, Download, X, Zap, LogIn, LogOut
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
const emptyRecord = () => ({ activities: [], done: false, notes: "" });
const makeInitial = () => ({
  names: [...DEFAULT_NAMES],
  records: [{}, {}],
  weights: [{}, {}],
  createdAt: new Date().toISOString()
});
const getRecord = (data, person, day) => data.records[person][day] || emptyRecord();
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

function App({user, onLogout}) {
  const [data, setData] = useState(() => {
    try { return withDefaultNames({ ...makeInitial(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }); }
    catch { return makeInitial(); }
  });
  const [selectedDay, setSelectedDay] = useState(0);
  const [person, setPerson] = useState(USERS[user]);
  const [tab, setTab] = useState("overview");
  const [toast, setToast] = useState("");
  const importRef = useRef(null);

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(data)); }, [data]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const selectedDate = addDays(START, selectedDay);
  const todayIndex = Math.min(TOTAL_DAYS - 1, Math.max(0, dayIndex(iso(new Date()))));
  const stats = useMemo(() => data.records.map((records, p) => {
    const entries = Object.entries(records);
    const completed = entries.filter(([,r]) => r.done).length;
    const workoutDays = entries.filter(([,r]) => r.done && workoutCount(r) > 0).length;
    const restDays = entries.filter(([,r]) => r.done && isRest(r)).length;
    const activityTotal = entries.reduce((sum,[,r]) => sum + r.activities.length, 0);
    const progress = Math.round(completed / TOTAL_DAYS * 100);
    const weekly = Array.from({length:11}, (_,w) => {
      const from = w*7, to = Math.min(from+7,TOTAL_DAYS);
      return entries.filter(([k,r]) => { const i=dayIndex(k); return i>=from && i<to && r.done; }).length;
    });
    return { completed, workoutDays, restDays, activityTotal, progress, weekly };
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
      try { const parsed=JSON.parse(reader.result); if (!parsed.records || !parsed.names) throw new Error(); setData(parsed); setToast("Backup imported"); }
      catch { setToast("That backup file is not valid"); }
    };
    reader.readAsText(file);
  };
  const reset = () => {
    if (confirm("Reset all challenge data on this browser? Export a backup first if needed.")) {
      setData(makeInitial()); setSelectedDay(0); setToast("Challenge data reset");
    }
  };

  const personStats = stats[person];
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
        <div><div className="eyebrow">75-DAY TRANSFORMATION</div><h1>{tab==="overview"?"Challenge overview":tab==="tracker"?"Daily activity tracker":"Progress & consistency"}</h1></div>
        <div className="top-actions">
          <button className="icon-button" title="Export backup" onClick={exportData}><Download size={17}/></button>
          <button className="icon-button" title="Import backup" onClick={()=>importRef.current?.click()}><Upload size={17}/></button>
          <input ref={importRef} type="file" accept="application/json" hidden onChange={e=>importData(e.target.files?.[0])}/>
          <div className="avatar" title={`Logged in as ${user}`}>{user[0].toUpperCase()}</div>
          <button className="icon-button" title="Log out" onClick={onLogout}><LogOut size={17}/></button>
        </div>
      </header>

      <section className="welcome-row">
        <div><div className="eyebrow">YOUR CHALLENGE WINDOW</div><div className="welcome-title">Small steps. <span>Big change.</span></div><p>Track workouts, recovery days and consistency for two people.</p></div>
        <div className="date-pill"><CalendarDays size={17}/>{fmt(START)} — {fmt(addDays(START,74))}</div>
      </section>

      <div className="person-switch">
        {data.names.map((name,p)=><button key={p} className={`person-tab ${person===p?"selected":""}`} onClick={()=>setPerson(p)}><span className={`person-dot dot-${p}`}></span>{name || DEFAULT_NAMES[p]}</button>)}
        <button className="edit-name" onClick={()=>{const n=prompt("Enter participant name",data.names[person]); if(n?.trim()) rename(person,n.trim());}}><Settings2 size={15}/> Edit name</button>
      </div>

      {tab==="overview" && <Overview data={data} stats={stats} selectedDay={selectedDay} setSelectedDay={setSelectedDay} setTab={setTab} person={person}/>}
      {tab==="tracker" && <Tracker person={person} data={data} selectedDay={selectedDay} setSelectedDay={setSelectedDay} updateRecord={updateRecord} toggleActivity={toggleActivity} selectedDate={selectedDate} selectedRecord={selectedRecord} week={week} weekDays={weekDays} setWeight={setWeight}/>}
      {tab==="progress" && <Progress data={data} stats={stats} person={person} setWeight={setWeight}/>}

      <footer className="footer"><span>{APP_NAME.toUpperCase()}</span><span>Saved automatically in this browser</span><button onClick={reset}><RotateCcw size={13}/> Reset data</button></footer>
    </main>
    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>;
}

function Overview({data,stats,selectedDay,setSelectedDay,setTab,person}) {
  const s=stats[person];
  const bars=s.weekly;
  const max=Math.max(7,...bars);
  return <div className="content">
    <div className="section-heading"><div><h2>At a glance</h2><p>Your challenge snapshot for {data.names[person]}</p></div><button className="primary-btn" onClick={()=>setTab("tracker")}><Plus size={16}/> Log today's activity</button></div>
    <div className="stats-grid">
      <Stat icon={<Trophy/>} label="Challenge progress" value={`${s.progress}%`} sub={`${s.completed} of 75 days logged`} tone="purple"/>
      <Stat icon={<Dumbbell/>} label="Workout days" value={s.workoutDays} sub="Days with training logged" tone="blue"/>
      <Stat icon={<Moon/>} label="Rest days" value={s.restDays} sub="Recovery days recorded" tone="green"/>
      <Stat icon={<Flame/>} label="Activities selected" value={s.activityTotal} sub="Total activity selections" tone="orange"/>
    </div>
    <div className="two-col">
      <div className="panel chart-panel">
        <div className="panel-head"><div><h3>Weekly consistency</h3><p>Days logged per challenge week</p></div><span className="soft-tag">11 weeks</span></div>
        <div className="bar-chart">{bars.map((v,i)=><div className="bar-col" key={i}><div className="bar-track"><div className="bar-fill" style={{height:`${Math.max(v?8:2,v/max*100)}%`}} title={`${v} days`}></div></div><span>W{i+1}</span></div>)}</div>
        <div className="chart-legend"><span><i></i> Logged days</span><span>Goal: consistent weekly tracking</span></div>
      </div>
      <div className="panel focus-panel">
        <div className="panel-head"><div><h3>Challenge focus</h3><p>Keep your weekly rhythm balanced</p></div><Zap size={18} className="muted-icon"/></div>
        <div className="focus-line"><span>Workout sessions</span><b>{s.workoutDays}</b></div>
        <div className="focus-line"><span>Recovery days</span><b>{s.restDays}</b></div>
        <div className="focus-line"><span>Days remaining</span><b>{Math.max(0,75-s.completed)}</b></div>
        <div className="tip-box"><Target size={17}/><span>Record what you actually do. Rest and active recovery count as valid activities.</span></div>
      </div>
    </div>
    <div className="panel calendar-panel">
      <div className="panel-head"><div><h3>Challenge calendar</h3><p>Choose a day to log or review your activities</p></div><button className="text-btn" onClick={()=>setTab("tracker")}>Open tracker <ChevronRight size={15}/></button></div>
      <div className="calendar-grid">{Array.from({length:TOTAL_DAYS},(_,i)=>{
        const d=addDays(START,i), r=getRecord(data,person,d), status=r.done?"logged":r.activities.length?"partial":"";
        return <button key={i} className={`day-cell ${status} ${i===selectedDay?"current":""}`} onClick={()=>{setSelectedDay(i);setTab("tracker")}} title={`${fmt(d)} ${r.activities.join(", ")}`}><small>{i+1}</small><b>{parseInt(d.slice(-2),10)}</b></button>
      })}</div>
      <div className="calendar-legend"><span><i className="legend-logged"></i> Logged</span><span><i className="legend-partial"></i> Activities selected</span><span><i className="legend-empty"></i> Not started</span></div>
    </div>
  </div>;
}

function Stat({icon,label,value,sub,tone}) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-sub">{sub}</div></div>;
}

function Tracker({person,data,selectedDay,setSelectedDay,updateRecord,toggleActivity,selectedDate,selectedRecord,week,weekDays,setWeight}) {
  const done=selectedRecord.done;
  return <div className="content">
    <div className="tracker-top">
      <div><div className="eyebrow">WEEK {week} · DAY {selectedDay+1} OF 75</div><h2>{fmt(selectedDate,{weekday:"long",day:"numeric",month:"long"})}</h2><p>Choose every activity you completed. Multiple selections are supported.</p></div>
      <div className="day-arrows"><button className="icon-button" disabled={selectedDay===0} onClick={()=>setSelectedDay(v=>Math.max(0,v-1))}><ChevronLeft/></button><button className="icon-button" disabled={selectedDay===74} onClick={()=>setSelectedDay(v=>Math.min(74,v+1))}><ChevronRight/></button></div>
    </div>
    <div className="panel week-strip">
      {weekDays.map(i=><button key={i} className={`week-day ${i===selectedDay?"active":""} ${getRecord(data,person,addDays(START,i)).done?"has-log":""}`} onClick={()=>setSelectedDay(i)}><span>{parseISO(addDays(START,i)).toLocaleDateString("en-IN",{weekday:"short"})}</span><b>{parseISO(addDays(START,i)).getDate()}</b><i></i></button>)}
    </div>
    <div className="tracker-layout">
      <div className="panel activity-panel">
        <div className="panel-head"><div><h3>What did you do today?</h3><p>Select all activities that apply</p></div><span className="soft-tag">{selectedRecord.activities.length} selected</span></div>
        <div className="activity-grid">{ACTIVITIES.map((a,i)=>{
          const checked=selectedRecord.activities.includes(a);
          return <button key={a} className={`activity-option ${checked?"checked":""} ${a==="Rest"?"rest-option":""}`} onClick={()=>toggleActivity(person,selectedDay,a)}>
            <span className="check-square">{checked?<Check size={15}/>:null}</span><span>{a}</span>
          </button>;
        })}</div>
        <div className="field-label">NOTES</div>
        <textarea value={selectedRecord.notes} onChange={e=>updateRecord(person,selectedDay,{notes:e.target.value})} placeholder="Add sets, reps, duration, how you felt..." rows="3"/>
        <div className="tracker-actions">
          <label className="done-toggle"><input type="checkbox" checked={done} onChange={e=>updateRecord(person,selectedDay,{done:e.target.checked})}/><span className="fake-check"><Check size={14}/></span> Mark day as logged</label>
          <button className="primary-btn" onClick={()=>updateRecord(person,selectedDay,{done:true})}><Save size={16}/> Save day</button>
        </div>
      </div>
      <div className="right-stack">
        <div className="panel summary-panel"><h3>Day summary</h3><div className="summary-number">{selectedRecord.activities.length}<small> activities</small></div><div className="summary-list">{selectedRecord.activities.length?selectedRecord.activities.map(a=><span key={a}>{a}</span>):<p>No activities selected yet.</p>}</div><div className="summary-status"><span className={done?"status-dot green-dot":"status-dot"}></span>{done?"Day logged":"Not marked complete"}</div></div>
        <div className="panel weight-panel"><h3>Weight check-in</h3><p>Optional morning weight</p><div className="weight-input"><input type="number" min="0" step="0.1" placeholder="e.g. 85.0" value={data.weights[person][selectedDate]||""} onChange={e=>setWeight(person,selectedDay,e.target.value)}/><span>kg</span></div></div>
      </div>
    </div>
  </div>;
}

function Progress({data,stats,person,setWeight}) {
  const s=stats[person];
  const entries=Object.entries(data.weights[person]).filter(([,v])=>v!=="").sort(([a],[b])=>a.localeCompare(b));
  const first=entries.length?Number(entries[0][1]):null, latest=entries.length?Number(entries[entries.length-1][1]):null;
  return <div className="content">
    <div className="section-heading"><div><h2>Your progress</h2><p>Consistency and body-weight check-ins for {data.names[person]}</p></div></div>
    <div className="stats-grid">
      <Stat icon={<Target/>} label="Days logged" value={s.completed} sub="Out of 75 days" tone="purple"/>
      <Stat icon={<Dumbbell/>} label="Workout days" value={s.workoutDays} sub="Training recorded" tone="blue"/>
      <Stat icon={<Moon/>} label="Rest days" value={s.restDays} sub="Rest recorded" tone="green"/>
      <Stat icon={<TrendingUp/>} label="Weight change" value={first!==null&&latest!==null?`${(latest-first)>0?"+":""}${(latest-first).toFixed(1)} kg`:"—"} sub={`${entries.length} weigh-ins`} tone="orange"/>
    </div>
    <div className="panel progress-panel"><div className="panel-head"><div><h3>Weight log</h3><p>Enter weight in the daily tracker to build this history</p></div></div>
      {entries.length?<div className="weight-table"><div className="weight-row weight-head"><span>Date</span><span>Weight</span><span>Change from first</span></div>{entries.map(([d,v])=><div className="weight-row" key={d}><span>{fmt(d)}</span><b>{Number(v).toFixed(1)} kg</b><span>{(Number(v)-first)>0?"+":""}{(Number(v)-first).toFixed(1)} kg</span></div>)}</div>:<div className="empty-state"><TrendingUp size={30}/><b>No weigh-ins yet</b><span>Open Daily tracker and add your morning weight.</span></div>}
    </div>
  </div>;
}

createRoot(document.getElementById("root")).render(<Root/>);
