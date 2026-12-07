// ============ Views ============
import { I18N, LANGS, t } from "./i18n.js";
import { EXERCISES, PATHS, MEALS } from "./data.js";
import { store, todayISO, computeAdherence, streakDays, achievements } from "./store.js";
import { buildPlan, weeklyAssessment, assistantReply } from "./ai.js";
import { toast, modal, closeModal, drawLineChart, drawBarChart, esc } from "./ui.js";

const app = () => document.getElementById("app");
const S = () => store.get();
const exName = (ex, lang) => ex.name[lang] || ex.name.en;
const getEx = id => EXERCISES.find(e => e.id === id);

export function nav(to) { location.hash = to; }

/* ---------- shared shell ---------- */
const NAV_ITEMS = [
  { route: "home", icon: "🏠", key: "myPath" },
  { route: "paths", icon: "🗺️", key: "pathsTitle" },
  { route: "library", icon: "📚", key: "libraryTitle" },
  { route: "progress", icon: "📈", key: "progressTitle" },
  { route: "nutrition", icon: "🥗", key: "nutritionTitle" },
];

function shell(active, contentHtml, { bare = false } = {}) {
  if (bare) return contentHtml;
  const lang = S().lang || "ar";
  const premium = S().sub.plan !== "free";
  return `
    <header class="topbar">
      <div class="brand" data-nav="home"><span class="brand-logo">⏱️</span><span>${esc(t("appName", {}, lang))}</span>${premium ? `<span class="pill">${esc(t("premiumBadge", {}, lang))}</span>` : ""}</div>
      <div class="spacer"></div>
      <button class="icon-btn" data-action="assistant" title="AI">🤖</button>
      <button class="icon-btn" data-action="subscribe" title="${esc(t("subscription", {}, lang))}">💎</button>
      <button class="icon-btn" data-action="toggle-theme" title="${esc(t("darkMode", {}, lang))}">${S().theme === "dark" ? "☀️" : "🌙"}</button>
      <button class="icon-btn" data-action="open-lang" title="${esc(t("language", {}, lang))}">🌐</button>
    </header>
    ${adBanner(lang)}
    <main class="page fade-in">${contentHtml}</main>
    <nav class="bottom-nav">
      ${NAV_ITEMS.map(n => `
        <button data-nav="${n.route}" class="${active === n.route ? "active" : ""}">
          <span class="ic">${n.icon}</span><span>${esc(t(n.key, {}, lang))}</span>
        </button>`).join("")}
      <button data-nav="settings" class="${active === "settings" ? "active" : ""}">
        <span class="ic">⚙️</span><span>${esc(t("settingsTitle", {}, lang))}</span>
      </button>
    </nav>`;
}

function adBanner(lang) {
  const s = S();
  if (s.sub.plan !== "free" || s.sub.adDismissed) return "";
  return `
    <div class="ad-banner" style="margin-top:60px; margin-inline:18px; max-width:1044px; margin-inline:auto;">
      <span class="tag">${esc(t("adsNote", {}, lang))}</span>
      <span>${esc(t("freeDesc", {}, lang))}</span>
      <button data-action="dismiss-ad" title="${esc(t("dismissAd", {}, lang))}">✕</button>
    </div>`;
}

/* ---------- 1. Welcome ---------- */
function welcomeView() {
  const lang = S().lang || "ar";
  return `
  <div class="hero">
    <div class="blob b1"></div><div class="blob b2"></div>
    <div class="hero-badge">⏱️</div>
    <h1>${esc(t("welcomeTitle", {}, lang))} <span>${esc(t("welcomeTitleAccent", {}, lang))}</span></h1>
    <p>${esc(t("tagline", {}, lang))}</p>
    <p style="font-size:.9rem">${esc(t("welcomeText", {}, lang))}</p>
    <div style="width:100%;max-width:460px">
      <p class="muted" style="margin-bottom:10px;font-weight:700">${esc(t("chooseLanguage", {}, lang))}</p>
      <div class="lang-grid">
        ${LANGS.map(l => `
          <button class="lang-btn ${lang === l.code ? "on" : ""}" data-lang="${l.code}">
            ${l.flag} ${esc(l.label)}
          </button>`).join("")}
      </div>
    </div>
    <button class="btn btn-primary btn-block" style="max-width:460px" data-action="go-auth">${esc(t("getStarted", {}, lang))} →</button>
    <p class="fine-print" style="max-width:460px">${esc(t("notMedicalAdvice", {}, lang))}</p>
  </div>`;
}

function welcomeAfter(root) {
  root.querySelectorAll("[data-lang]").forEach(b => b.addEventListener("click", () => {
    store.set({ lang: b.dataset.lang });
    applyLangTheme();
    render();
  }));
  root.querySelector("[data-action='go-auth']")?.addEventListener("click", () => {
    if (S().user && !S().onboarded) nav("onboarding");
    else if (S().user && S().onboarded) nav("home");
    else nav("login");
  });
}

/* ---------- 2. Auth ---------- */
let authMode = "login";
function authView() {
  const lang = S().lang || "ar";
  const login = authMode === "login";
  return `
  <main class="page narrow fade-in">
    <div class="card" style="padding:26px">
      <h2 style="font-size:1.4rem;margin-bottom:4px">${esc(t(login ? "loginTitle" : "signupTitle", {}, lang))}</h2>
      <p class="muted" style="margin-bottom:18px">${esc(t(login ? "loginSubtitle" : "signupSubtitle", {}, lang))}</p>
      ${login ? "" : `
      <div class="field"><label>${esc(t("fullName", {}, lang))}</label>
        <input class="input" id="f-name" type="text" /></div>`}
      <div class="field"><label>${esc(t("email", {}, lang))}</label>
        <input class="input" id="f-email" type="text" placeholder="name@mail.com / +9665…" /></div>
      <div class="field"><label>${esc(t("password", {}, lang))}</label>
        <input class="input" id="f-pass" type="password" /></div>
      <p class="error-text" id="auth-error" hidden></p>
      <button class="btn btn-primary btn-block" id="auth-submit">${esc(t(login ? "loginBtn" : "signupBtn", {}, lang))}</button>
      <div class="divider">${esc(t("orContinueWith", {}, lang))}</div>
      <div class="social-row">
        ${[["Google", "🔴"], ["Apple", "🍎"], ["Facebook", "🔵"], ["X", "✖️"]].map(([p, ic]) => `
          <button class="btn btn-outline social-btn" data-social="${p}">${ic} ${esc(t("with" + p, {}, lang))}</button>`).join("")}
      </div>
      <p class="hint" style="margin-top:16px;text-align:center">
        ${esc(t(login ? "noAccount" : "haveAccount", {}, lang))}
        <a href="#" id="auth-switch" style="font-weight:700">${esc(t(login ? "signupBtn" : "loginBtn", {}, lang))}</a>
      </p>
      <p class="hint" style="text-align:center">🔒 ${esc(t("demoAuthNote", {}, lang))}</p>
    </div>
    <p class="fine-print" style="margin-top:14px;text-align:center">${esc(t("notMedicalAdvice", {}, lang))}</p>
  </main>`;
}

function authAfter(root) {
  const lang = S().lang || "ar";
  const err = root.querySelector("#auth-error");
  const doAuth = (name, provider) => {
    const email = root.querySelector("#f-email")?.value.trim() || "";
    const pass = root.querySelector("#f-pass")?.value || "";
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /^\+?[\d\s-]{7,}$/.test(email);
    if (!valid && !provider) { err.textContent = t("invalidEmail", {}, lang); err.hidden = false; return; }
    if (!provider && pass.length < 6) { err.textContent = t("shortPassword", {}, lang); err.hidden = false; return; }
    store.set({ user: { name: name || email.split("@")[0] || "User", email, provider: provider || "email" } });
    nav(S().onboarded ? "home" : "onboarding");
  };
  root.querySelector("#auth-submit").addEventListener("click", () => {
    const name = root.querySelector("#f-name")?.value.trim();
    doAuth(name, null);
  });
  root.querySelectorAll("[data-social]").forEach(b => b.addEventListener("click", () => doAuth(null, b.dataset.social)));
  root.querySelector("#auth-switch").addEventListener("click", (e) => {
    e.preventDefault(); authMode = authMode === "login" ? "signup" : "login"; render();
  });
}

/* ---------- 3. Onboarding wizard ---------- */
const OB_STEPS = ["name", "age", "gender", "body", "level", "goal", "sports", "schedule", "place", "equip", "health", "consent"];
let obDraft = null;
function obData() {
  if (!obDraft) {
    const p = S().profile || {};
    obDraft = {
      name: p.name || S().user?.name || "", age: p.age ?? 25, gender: p.gender ?? "preferNotSay",
      height: p.height ?? 170, weight: p.weight ?? 70, level: p.level ?? "beginner", goal: p.goal ?? "health",
      sports: p.sports ?? [], daysPerWeek: p.daysPerWeek ?? 3, sessionMinutes: p.sessionMinutes ?? 30,
      place: p.place ?? "home", equipment: p.equipment ?? ["none"],
      injuries: p.injuries ?? "", conditions: p.conditions ?? "", medications: p.medications ?? "",
      consent: S().consent === true,
    };
  }
  return obDraft;
}

function onboardingView(step = 0) {
  const lang = S().lang || "ar";
  const d = obData();
  const total = OB_STEPS.length;
  const key = OB_STEPS[step];
  const pct = Math.round(((step + 1) / total) * 100);
  let body = "";
  if (key === "name") body = `
    <div class="field"><label>${esc(t("obNameLabel", {}, lang))}</label>
      <input class="input" id="ob-name" value="${esc(d.name)}" /></div>`;
  if (key === "age") body = `
    <div class="field"><label>${esc(t("ageYears", {}, lang))}</label>
      <input class="input" id="ob-age" type="number" min="10" max="100" value="${d.age}" /></div>`;
  if (key === "gender") body = `
    <div class="chip-row">
      ${[["male", "♂"], ["female", "♀"], ["preferNotSay", "🚫"]].map(([v, ic]) => `
      <button class="chip ${d.gender === v ? "on" : ""}" data-ob-gender="${v}">${ic} ${esc(t(v, {}, lang))}</button>`).join("")}
    </div>`;
  if (key === "body") body = `
    <div class="field"><label>${esc(t("heightCm", {}, lang))}</label>
      <input class="input" id="ob-height" type="number" min="100" max="230" value="${d.height}" /></div>
    <div class="field"><label>${esc(t("weightKg", {}, lang))}</label>
      <input class="input" id="ob-weight" type="number" min="30" max="250" value="${d.weight}" /></div>`;
  if (key === "level") body = `
    <div class="grid" style="gap:10px">
      ${["beginner", "intermediate", "advanced"].map(l => `
      <button class="row-item hover" data-ob-level="${l}" style="${d.level === l ? "border-color:var(--purple-500)" : ""}">
        <span class="row-icon">${["🌱", "🔥", "⚡"][["beginner", "intermediate", "advanced"].indexOf(l)]}</span>
        <span class="row-body"><span class="row-title">${esc(t("level" + l[0].toUpperCase() + l.slice(1), {}, lang))}</span>
        <span class="row-sub">${esc(t("level" + l[0].toUpperCase() + l.slice(1) + "Desc", {}, lang))}</span></span>
      </button>`).join("")}
    </div>`;
  if (key === "goal") body = `
    <div class="chip-row">
      ${[["goalFatLoss", "🔥"], ["goalMuscle", "💪"], ["goalEndurance", "🏃"], ["goalHealth", "❤️"]].map(([k, ic]) => {
        const v = { goalFatLoss: "fatloss", goalMuscle: "muscle", goalEndurance: "endurance", goalHealth: "health" }[k];
        return `<button class="chip ${d.goal === v ? "on" : ""}" data-ob-goal="${v}">${ic} ${esc(t(k, {}, lang))}</button>`;
      }).join("")}
    </div>`;
  if (key === "sports") body = `
    <p class="hint" style="margin-bottom:10px">${esc(t("sportsHint", {}, lang))}</p>
    <div class="chip-row">
      ${["Football", "Running", "Swimming", "Cycling", "Boxing", "Yoga", "Dancing", "Climbing", "Basketball"].map(s => `
      <button class="chip ${d.sports.includes(s.toLowerCase()) ? "on" : ""}" data-ob-sport="${s.toLowerCase()}">${esc(t("sport" + s, {}, lang))}</button>`).join("")}
    </div>`;
  if (key === "schedule") body = `
    <div class="field"><label>${esc(t("daysPerWeek", {}, lang))}: <b id="ob-days-val">${d.daysPerWeek}</b></label>
      <input type="range" id="ob-days" min="1" max="7" value="${d.daysPerWeek}" /></div>
    <div class="field"><label>${esc(t("sessionMinutes", {}, lang))}: <b id="ob-min-val">${d.sessionMinutes}</b></label>
      <input type="range" id="ob-min" min="10" max="75" step="5" value="${d.sessionMinutes}" /></div>`;
  if (key === "place") body = `
    <div class="chip-row">
      ${[["home", "🏠"], ["outdoor", "🌤️"], ["gym", "🏋️"]].map(([v, ic]) => `
      <button class="chip ${d.place === v ? "on" : ""}" data-ob-place="${v}">${ic} ${esc(t("place" + v[0].toUpperCase() + v.slice(1), {}, lang))}</button>`).join("")}
    </div>`;
  if (key === "equip") body = `
    <div class="chip-row">
      ${[["dumbbells", "🏋️"], ["bands", "🎗️"], ["bar", "🏗️"], ["mat", "🧘"], ["chair", "🪑"], ["none", "🚫"]].map(([v, ic]) => `
      <button class="chip ${d.equipment.includes(v) ? "on" : ""}" data-ob-eq="${v}">${ic} ${esc(t("equip" + v[0].toUpperCase() + v.slice(1), {}, lang))}</button>`).join("")}
    </div>`;
  if (key === "health") body = `
    <p class="hint" style="margin-bottom:12px">${esc(t("healthOptionalHint", {}, lang))}</p>
    <div class="field"><label>${esc(t("injuries", {}, lang))} · ${esc(t("optional", {}, lang))}</label>
      <input class="input" id="ob-injuries" value="${esc(d.injuries)}" /></div>
    <div class="field"><label>${esc(t("conditions", {}, lang))} · ${esc(t("optional", {}, lang))}</label>
      <input class="input" id="ob-conditions" value="${esc(d.conditions)}" /></div>
    <div class="field"><label>${esc(t("medications", {}, lang))} · ${esc(t("optional", {}, lang))}</label>
      <input class="input" id="ob-medications" value="${esc(d.medications)}" /></div>`;
  if (key === "consent") body = `
    <div class="info-box" style="margin-bottom:14px;line-height:1.8">${esc(t("healthConsentText", {}, lang))}</div>
    <label class="set-row" style="cursor:pointer">
      <span class="set-label">${esc(t("iConsent", {}, lang))}</span>
      <span class="switch"><input type="checkbox" id="ob-consent" ${d.consent ? "checked" : ""} /><span class="knob"></span></span>
    </label>
    <p class="error-text" id="ob-consent-err" hidden>${esc(t("consentRequired", {}, lang))}</p>`;
  return `
  <main class="page narrow fade-in">
    <div class="wizard-step">${esc(t("obStep", { n: step + 1, t: total }, lang))}</div>
    <div class="wizard-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
    <div class="card">
      <h2 class="wizard-title">${esc(t("ob" + key[0].toUpperCase() + key.slice(1) + "Title", {}, lang))}</h2>
      <div id="ob-body">${body}</div>
      <div class="wizard-nav">
        ${step > 0 ? `<button class="btn btn-outline" id="ob-back">← ${esc(t("back", {}, lang))}</button>` : ""}
        <button class="btn btn-primary" id="ob-next">${step === total - 1 ? esc(t("finish", {}, lang)) + " 🎉" : esc(t("next", {}, lang)) + " →"}</button>
      </div>
    </div>
  </main>`;
}

function onboardingAfter(root, step) {
  const lang = S().lang || "ar";
  const d = obData();
  const readInputs = () => {
    const g = id => root.querySelector(id)?.value;
    if (g("#ob-name") !== undefined && g("#ob-name") !== null) d.name = g("#ob-name").trim();
    if (g("#ob-age")) d.age = +g("#ob-age");
    if (g("#ob-height")) d.height = +g("#ob-height");
    if (g("#ob-weight")) d.weight = +g("#ob-weight");
    if (g("#ob-injuries") !== null) d.injuries = g("#ob-injuries");
    if (g("#ob-conditions") !== null) d.conditions = g("#ob-conditions");
    if (g("#ob-medications") !== null) d.medications = g("#ob-medications");
    const days = root.querySelector("#ob-days"); if (days) { d.daysPerWeek = +days.value; root.querySelector("#ob-days-val").textContent = days.value; }
    const mins = root.querySelector("#ob-min"); if (mins) { d.sessionMinutes = +mins.value; root.querySelector("#ob-min-val").textContent = mins.value; }
    d.consent = root.querySelector("#ob-consent")?.checked ?? d.consent;
  };
  root.querySelectorAll("[data-ob-gender]").forEach(b => b.addEventListener("click", () => { d.gender = b.dataset.obGender; render(); }));
  root.querySelectorAll("[data-ob-level]").forEach(b => b.addEventListener("click", () => { d.level = b.dataset.obLevel; render(); }));
  root.querySelectorAll("[data-ob-goal]").forEach(b => b.addEventListener("click", () => { d.goal = b.dataset.obGoal; render(); }));
  root.querySelectorAll("[data-ob-sport]").forEach(b => b.addEventListener("click", () => {
    const s = b.dataset.obSport;
    d.sports = d.sports.includes(s) ? d.sports.filter(x => x !== s) : [...d.sports, s];
    render();
  }));
  root.querySelectorAll("[data-ob-place]").forEach(b => b.addEventListener("click", () => { d.place = b.dataset.obPlace; render(); }));
  root.querySelectorAll("[data-ob-eq]").forEach(b => b.addEventListener("click", () => {
    const v = b.dataset.obEq;
    if (v === "none") { d.equipment = d.equipment.includes("none") ? [] : ["none"]; }
    else { d.equipment = d.equipment.filter(x => x !== "none"); d.equipment = d.equipment.includes(v) ? d.equipment.filter(x => x !== v) : [...d.equipment, v]; }
    render();
  }));
  root.querySelector("#ob-back")?.addEventListener("click", () => { readInputs(); obGo(step - 1); });
  root.querySelector("#ob-next").addEventListener("click", () => {
    readInputs();
    if (OB_STEPS[step] === "consent") {
      store.set({ consent: d.consent });
      if (!d.consent) { root.querySelector("#ob-consent-err").hidden = false; return; }
    }
    obGo(step + 1);
  });
}

function obGo(step) {
  const total = OB_STEPS.length;
  if (step >= total) {
    const d = obDraft;
    const profile = { name: d.name, age: d.age, gender: d.gender, height: d.height, weight: d.weight, level: d.level, goal: d.goal, sports: d.sports, daysPerWeek: d.daysPerWeek, sessionMinutes: d.sessionMinutes, place: d.place, equipment: d.equipment, injuries: d.injuries, conditions: d.conditions, medications: d.medications };
    const plan = buildPlan(profile);
    if (d.consent && d.weight) store.set({ weights: [{ date: todayISO(), kg: d.weight }] });
    store.set({ profile, onboarded: true, plan });
    obDraft = null;
    const lang = S().lang || "ar";
    toast(t("obDoneTitle", { name: profile.name || "🏃" }, lang), "success");
    nav("home");
    return;
  }
  location.hash = `#/onboarding/${step}`;
}

/* ---------- 4. Home ---------- */
function homeView() {
  const lang = S().lang || "ar";
  const s = S();
  if (!s.onboarded) { setTimeout(() => nav("onboarding"), 0); return ""; }
  const adh = computeAdherence();
  const plan = s.plan;
  const path = PATHS.find(p => p.id === plan?.pathId);
  const streak = streakDays();
  const todayDone = s.sessions.some(x => x.date.slice(0, 10) === todayISO());
  const planEx = (plan?.exerciseIds || []).map(getEx).filter(Boolean);
  return shell("home", `
    <h1 style="font-size:1.5rem;font-weight:800;margin-bottom:14px">${esc(t("hello", { name: s.profile.name || s.user?.name || "" }, lang))}</h1>
    <div class="card card-3d hover" style="margin-bottom:14px;cursor:pointer" data-nav="session">
      <p class="pill green" style="background:rgba(255,255,255,.18);color:#fff">${esc(t("todayWorkout", {}, lang))}</p>
      <h2 style="font-size:1.35rem;margin:10px 0 6px">${esc(path ? path.name[lang] || path.name.en : "—")}</h2>
      <p style="opacity:.85;font-size:.9rem;margin-bottom:14px">${planEx.slice(0, 4).map(e => e.emoji + " " + exName(e, lang)).join(" · ")}…</p>
      <div class="flex" style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn ${todayDone ? "btn-outline" : "btn-green"}" data-nav="session" style="color:${todayDone ? "#fff" : ""};border-color:${todayDone ? "rgba(255,255,255,.4)" : "transparent"}">
          ${todayDone ? "✓ " + esc(t("startWorkout", {}, lang)) : "▶ " + esc(t("startWorkout", {}, lang))}
        </button>
        <button class="btn btn-ghost" data-nav="paths" style="background:rgba(255,255,255,.14);color:#fff">${esc(t("viewPath", {}, lang))}</button>
      </div>
    </div>
    <div class="card hover" style="margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <h3 style="font-size:1rem">${esc(t("weeklyProgress", {}, lang))}</h3>
        <span class="pill">${esc(t("sessionsThisWeek", { n: adh.done, t: adh.target }, lang))}</span>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${adh.pct}%"></div></div>
      <div class="grid cols-2 three" style="margin-top:14px">
        <div class="stat"><div class="big-num">${streak}</div><div class="lbl">🔥 ${esc(t("streakDays", {}, lang))}</div></div>
        <div class="stat"><div class="big-num">${s.sessions.length}</div><div class="lbl">🏋️ ${esc(t("workoutsCompleted", { n: s.sessions.length }, lang))}</div></div>
        <div class="stat"><div class="big-num">${plan?.volume ?? 100}%</div><div class="lbl">📊 ${esc(t("weeklyProgress", {}, lang))}</div></div>
      </div>
    </div>
    ${s.assessment.pending || (adh.done >= adh.target && adh.target > 0) ? `
    <div class="card hover" style="margin-bottom:14px;cursor:pointer" data-nav="assessment">
      <div style="display:flex;align-items:center;gap:12px">
        <span class="row-icon">🧠</span>
        <div style="flex:1"><div class="row-title">${esc(t("weeklyAssessmentDue", {}, lang))}</div>
        <div class="row-sub">${esc(t("assessNow", {}, lang))}</div></div>
        <span>→</span>
      </div>
    </div>` : ""}
    <h3 class="section-title">${esc(t("achievements", {}, lang))}</h3>
    <div class="grid cols-2 three">
      ${achievements().map(a => `
        <div class="card hover ${a.unlocked ? "" : "badge-lock"}" style="text-align:center">
          <div style="font-size:2rem">${a.icon}</div>
          <div class="muted" style="margin-top:6px;font-size:.78rem">${a.unlocked ? a.need + " × " + esc(t("sessionTitle", {}, lang)) : esc(t("locked", {}, lang)) + " · " + a.need}</div>
        </div>`).join("")}
    </div>
    <h3 class="section-title">${esc(t("reminders", {}, lang))}</h3>
    <div class="card">
      ${s.reminders.daily
        ? `<div class="row-item" data-nav="settings"><span class="row-icon">⏰</span><div class="row-body"><div class="row-title">${esc(t("dailyReminder", {}, lang))}</div><div class="row-sub">${esc(s.reminders.dailyTime)} · ${esc(t("quietHours", {}, lang))} ${esc(s.reminders.quietFrom)}→${esc(s.reminders.quietTo)}</div></div><span>→</span></div>`
        : `<p class="muted">${esc(t("noReminders", {}, lang))}</p>`}
    </div>
  `);
}

/* ---------- 5. Paths ---------- */
function pathsView() {
  const lang = S().lang || "ar";
  const activeId = S().plan?.pathId;
  return shell("paths", `
    <div class="page-head"><div>
      <h2 class="page-title">${esc(t("pathsTitle", {}, lang))}</h2>
      <p class="page-sub">${esc(t("pathsSubtitle", {}, lang))}</p>
    </div></div>
    <div class="grid cols-2">
      ${PATHS.map(p => {
        const active = p.id === activeId;
        return `
        <div class="card hover" style="${active ? "border-color:var(--green-500)" : ""}">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
            <span class="row-icon">${p.emoji}</span>
            ${active ? `<span class="pill green">✓ ${esc(t("pathActive", {}, lang))}</span>` : ""}
          </div>
          <h3 style="font-size:1.05rem">${esc(p.name[lang] || p.name.en)}</h3>
          <p class="muted" style="margin:6px 0 10px">${esc(p.desc[lang] || p.desc.en)}</p>
          <div class="muscle-tags" style="margin-bottom:14px">
            <span class="pill">🗓 ${esc(t("weeks", { n: p.weeks }, lang))}</span>
            <span class="pill">🎯 ${esc(t("level" + p.level[0].toUpperCase() + p.level.slice(1), {}, lang))}</span>
            <span class="pill">🏋️ ${esc(t("exercises", { n: p.exerciseIds.length }, lang))}</span>
          </div>
          <button class="btn ${active ? "btn-outline" : "btn-primary"} btn-sm" data-path="${p.id}" ${active ? "disabled" : ""}>
            ${active ? esc(t("pathActive", {}, lang)) : esc(t("pathStart", {}, lang))}
          </button>
        </div>`;
      }).join("")}
    </div>
  `);
}

function pathsAfter(root) {
  root.querySelectorAll("[data-path]").forEach(b => b.addEventListener("click", () => {
    const p = PATHS.find(x => x.id === b.dataset.path);
    const s = S();
    const plan = buildPlan({ ...s.profile, goal: p.goal, level: p.level, place: p.place });
    plan.pathId = p.id;
    plan.exerciseIds = filterForProfile(s.profile, p.exerciseIds);
    store.set({ plan: { ...plan, history: [...(s.plan?.history || [])], previousPathId: s.plan?.pathId } });
    toast("✓ " + (p.name[S().lang] || p.name.en), "success");
    render();
  }));
}

function filterForProfile(profile, ids) {
  const eq = profile.equipment || ["none"];
  const hasEq = eq.includes("none") ? ["none"] : eq.concat("none");
  const order = { beginner: 0, intermediate: 1, advanced: 2 };
  const max = order[profile.level || "beginner"];
  const ok = ids.map(getEx).filter(e => e && hasEq.includes(e.equipment) && order[e.level] <= max).map(e => e.id);
  return ok.length >= 4 ? ok : ids.slice(0, 6);
}

/* ---------- 6. Exercise library ---------- */
let libFilters = { q: "", muscle: "all", level: "all", equipment: "all", duration: "all" };
function libraryView() {
  const lang = S().lang || "ar";
  const f = libFilters;
  const muscleKeys = ["chest", "back", "legs", "glutes", "core", "shoulders", "arms", "cardio", "full-body"];
  let list = EXERCISES.filter(ex => {
    if (f.q && !(exName(ex, lang) + ex.id).toLowerCase().includes(f.q.toLowerCase())) return false;
    if (f.muscle !== "all" && !ex.muscles.includes(f.muscle)) return false;
    if (f.level !== "all" && ex.level !== f.level) return false;
    if (f.equipment !== "all" && ex.equipment !== f.equipment) return false;
    if (f.duration !== "all") {
      const mins = ex.type === "time" ? (ex.reps * ex.sets) / 60 : (ex.reps * 4 * ex.sets + ex.restSec * ex.sets) / 60;
      if (f.duration === "short" && mins > 5) return false;
      if (f.duration === "medium" && (mins <= 5 || mins > 10)) return false;
      if (f.duration === "long" && mins <= 10) return false;
    }
    return true;
  });
  const chip = (group, val, label) => `<button class="chip ${f[group] === val ? "on" : ""}" data-filter="${group}" data-val="${val}">${esc(label, lang)}</button>`;
  return shell("library", `
    <div class="page-head"><div><h2 class="page-title">${esc(t("libraryTitle", {}, lang))}</h2>
      <p class="page-sub">${esc(t("results", { n: list.length }, lang))}</p></div></div>
    <div class="field"><input class="input" id="lib-q" type="search" placeholder="${esc(t("searchPlaceholder", {}, lang))}" value="${esc(f.q)}" /></div>
    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px">
      <div class="chip-row">${chip("muscle", "all", t("filterMuscle", {}, lang) + ": " + t("all", {}, lang))}
        ${muscleKeys.map(m => chip("muscle", m, t("muscle" + m.split("-")[0].toUpperCase() + m.split("-").slice(1).map(x => x[0].toUpperCase() + x.slice(1)).join(""), {}, lang))).join("")}
      </div>
      <div class="chip-row">${chip("level", "all", t("filterLevel", {}, lang) + ": " + t("all", {}, lang))}
        ${["beginner", "intermediate", "advanced"].map(l => chip("level", l, t("level" + l[0].toUpperCase() + l.slice(1), {}, lang))).join("")}
      </div>
      <div class="chip-row">${chip("equipment", "all", t("filterEquipment", {}, lang) + ": " + t("all", {}, lang))}
        ${["none", "dumbbells", "bands", "bar", "mat", "chair"].map(e => chip("equipment", e, t("equip" + e[0].toUpperCase() + e.slice(1), {}, lang))).join("")}
      </div>
      <div class="chip-row">${chip("duration", "all", t("filterDuration", {}, lang) + ": " + t("all", {}, lang))}
        ${chip("duration", "short", t("durShort", {}, lang))}${chip("duration", "medium", t("durMedium", {}, lang))}${chip("duration", "long", t("durLong", {}, lang))}
        <button class="chip" data-filter="clear">✕ ${esc(t("clearFilters", {}, lang))}</button>
      </div>
    </div>
    ${list.length ? `<div class="grid">${list.map(ex => `
      <div class="row-item hover" data-ex="${ex.id}">
        <span class="row-icon">${ex.emoji}</span>
        <div class="row-body">
          <div class="row-title">${esc(exName(ex, lang))}</div>
          <div class="row-sub">${ex.muscles.map(m => t("muscle" + m.split("-")[0].toUpperCase() + m.split("-").slice(1).map(x => x[0].toUpperCase() + x.slice(1)).join(""), {}, lang)).join(" · ")} · ${ex.sets}×${ex.reps}${ex.type === "reps" ? " " + t("reps", {}, lang) : " " + t("sec", {}, lang)}</div>
        </div>
        <span class="pill">${esc(t("level" + ex.level[0].toUpperCase() + ex.level.slice(1), {}, lang))}</span>
      </div>`).join("")}</div>`
      : `<div class="card" style="text-align:center;padding:34px"><p class="muted">${esc(t("noResults", {}, lang))}</p></div>`}
  `);
}

function libraryAfter(root) {
  const lang = S().lang || "ar";
  const q = root.querySelector("#lib-q");
  q?.addEventListener("input", () => { libFilters.q = q.value; render(); setTimeout(() => { const n = root.querySelector("#lib-q"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 0); });
  root.querySelectorAll("[data-filter]").forEach(b => b.addEventListener("click", () => {
    if (b.dataset.filter === "clear") { libFilters = { q: "", muscle: "all", level: "all", equipment: "all", duration: "all" }; }
    else libFilters[b.dataset.filter] = b.dataset.val;
    render();
  }));
  root.querySelectorAll("[data-ex]").forEach(b => b.addEventListener("click", () => nav("exercise/" + b.dataset.ex)));
}

/* ---------- 7. Exercise detail ---------- */
function exerciseView(id) {
  const lang = S().lang || "ar";
  const ex = getEx(id);
  if (!ex) { setTimeout(() => nav("library"), 0); return ""; }
  const muscleLabel = m => t("muscle" + m.split("-")[0].toUpperCase() + m.split("-").slice(1).map(x => x[0].toUpperCase() + x.slice(1)).join(""), {}, lang);
  const easier = ex.altEasier ? getEx(ex.altEasier) : null;
  const harder = ex.altHarder ? getEx(ex.altHarder) : null;
  return shell("library", `
    <button class="btn btn-outline btn-sm" style="margin-bottom:14px" data-nav="library">← ${esc(t("libraryTitle", {}, lang))}</button>
    <div class="ex-media"><div class="orb"></div><span>${ex.emoji}</span></div>
    <p class="hint" style="text-align:center;margin-top:8px">🎬 ${esc(t("videoModel3d", {}, lang))}</p>
    <h2 class="page-title" style="margin:16px 0 6px">${esc(exName(ex, lang))}</h2>
    <div class="muscle-tags" style="margin-bottom:18px">
      <span class="pill">🎯 ${esc(t("level" + ex.level[0].toUpperCase() + ex.level.slice(1), {}, lang))}</span>
      ${ex.muscles.map(m => `<span class="pill green">${esc(muscleLabel(m))}</span>`).join("")}
      <span class="pill">${ex.sets} ${esc(t("sets", {}, lang))} × ${ex.reps}${ex.type === "reps" ? " " + esc(t("reps", {}, lang)) : " " + esc(t("sec", {}, lang))}</span>
      <span class="pill">🔥 ${esc(t("kcal", { n: ex.kcal * ex.sets }, lang))}</span>
    </div>
    <button class="btn btn-primary btn-block" data-nav="session/${ex.id}" style="margin-bottom:16px">▶ ${esc(t("startExercise", {}, lang))}</button>
    <div class="card" style="margin-bottom:12px">
      <h3 style="font-size:.98rem;margin-bottom:8px">📋 ${esc(t("howTo", {}, lang))}</h3>
      <p class="muted" style="line-height:1.8">${esc(ex.howTo[lang] || ex.howTo.en)}</p>
    </div>
    <div class="card" style="margin-bottom:12px">
      <h3 style="font-size:.98rem;margin-bottom:8px">🎯 ${esc(t("targetMuscles", {}, lang))}</h3>
      <div class="muscle-tags">${ex.muscles.map(m => `<span class="chip" style="cursor:default">${esc(muscleLabel(m))}</span>`).join("")}</div>
    </div>
    <div class="card" style="margin-bottom:12px">
      <h3 style="font-size:.98rem;margin-bottom:8px">⚠️ ${esc(t("commonMistakes", {}, lang))}</h3>
      <ul style="padding-inline-start:18px" class="muted" style="line-height:2">
        ${(ex.mistakes[lang] || ex.mistakes.en).map(m => `<li style="margin-bottom:4px">✗ ${esc(m)}</li>`).join("")}
      </ul>
    </div>
    ${ex.warn[lang] || ex.warn.en ? `<div class="warn-box" style="margin-bottom:12px">🚨 ${esc(ex.warn[lang] || ex.warn.en)}<br><span class="fine-print">${esc(t("notMedicalAdvice", {}, lang))}</span></div>` : ""}
    <div class="grid cols-2">
      ${easier ? `<div class="card hover" data-ex="${easier.id}" style="cursor:pointer">
        <p class="pill green">🌱 ${esc(t("easierAlt", {}, lang))}</p>
        <h4 style="margin-top:8px">${easier.emoji} ${esc(exName(easier, lang))}</h4></div>` : ""}
      ${harder ? `<div class="card hover" data-ex="${harder.id}" style="cursor:pointer">
        <p class="pill warn">🔥 ${esc(t("harderAlt", {}, lang))}</p>
        <h4 style="margin-top:8px">${harder.emoji} ${esc(exName(harder, lang))}</h4></div>` : ""}
    </div>
    <div style="height:8px"></div>
  `);
}

function exerciseAfter(root) {
  root.querySelectorAll("[data-ex]").forEach(b => b.addEventListener("click", () => nav("exercise/" + b.dataset.ex)));
}

/* ---------- 8. Session player ---------- */
let sess = null;
let sessTimer = null;
const RING_C = 2 * Math.PI * 118;

function stopSessTimer() { if (sessTimer) { clearInterval(sessTimer); sessTimer = null; } }

function workSeconds(ex, vol) {
  return ex.type === "time"
    ? Math.max(5, Math.round(ex.reps * vol))
    : Math.max(10, Math.round(ex.reps * 4 * vol));
}

function sessionView(id) {
  const lang = S().lang || "ar";
  const s = S();
  if (!s.onboarded || !s.plan) { setTimeout(() => nav("home"), 0); return ""; }
  const list = (id ? [id] : s.plan.exerciseIds || []).map(getEx).filter(Boolean);
  if (!list.length) { setTimeout(() => nav("library"), 0); return ""; }
  const vol = (s.plan.volume ?? 100) / 100;
  sess = {
    list, idx: 0, set: 1, phase: "prepare", remaining: 5, total: 5, paused: false,
    setsDone: 0, kcal: 0, pain: false, reps: 0, t0: Date.now(), pausedMs: 0, pauseAt: null,
    vol, restAdj: s.plan.restAdjust ?? 0, finished: false, doneIds: [],
  };
  sess.workSec = workSeconds(list[0], vol);
  const ex = list[0];
  const target = ex.type === "reps"
    ? Math.round(ex.reps * vol) + " " + t("reps", {}, lang)
    : Math.round(ex.reps * vol) + " " + t("sec", {}, lang);
  return `
  <main class="page fade-in" style="max-width:560px">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <span class="pill">${esc(t("sets", {}, lang))} <b id="set-pill">1</b> / ${ex.sets}</span>
      <button class="btn btn-ghost btn-sm" id="sess-exit">✕ ${esc(t("exitSession", {}, lang))}</button>
    </div>
    <div class="card card-3d" style="text-align:center;padding:26px 18px">
      <div class="session-ex" id="sess-ex">${ex.emoji} ${esc(exName(ex, lang))}</div>
      <div class="timer-ring" style="margin:18px auto">
        <svg viewBox="0 0 260 260">
          <circle cx="130" cy="130" r="118" fill="none" stroke="var(--border)" stroke-width="14"></circle>
          <circle id="ring" cx="130" cy="130" r="118" fill="none" stroke="var(--purple-500)" stroke-width="14"
            stroke-linecap="round" stroke-dasharray="${RING_C.toFixed(1)}" stroke-dashoffset="0"></circle>
        </svg>
        <div class="t-val"><div class="t-phase" id="t-phase"></div><div class="t-time" id="t-time">5</div></div>
      </div>
      <div class="reps-ctrl" style="justify-content:center;margin-bottom:18px">
        <button id="reps-minus" title="-">−</button>
        <span class="reps-val"><span id="reps-val">0</span> <span class="muted" id="reps-target" style="font-size:.85rem">/ ${esc(target)}</span></span>
        <button id="reps-plus" title="+">+</button>
      </div>
      <div class="session-controls">
        <button class="btn btn-outline" id="sess-pause">⏸ ${esc(t("pause", {}, lang))}</button>
        <button class="btn btn-outline" id="sess-skip">⏭ ${esc(t("skipSet", {}, lang))}</button>
        <button class="btn btn-outline" id="sess-swap">🔄 ${esc(t("swap", {}, lang))}</button>
      </div>
      <button class="btn pain-btn btn-block" id="sess-pain" style="margin-top:16px">🚨 ${esc(t("painButton", {}, lang))}</button>
    </div>
    <p class="fine-print" style="margin-top:12px;text-align:center">${esc(t("notMedicalAdvice", {}, lang))}</p>
  </main>`;
}

function sessionAfter(root) {
  const lang = S().lang || "ar";
  stopSessTimer();
  if (!sess) return;
  const $ = id => root.querySelector(id);
  const ring = $("#ring"), tTime = $("#t-time"), tPhase = $("#t-phase"), sessEx = $("#sess-ex");
  const repsVal = $("#reps-val"), setPill = $("#set-pill");

  const draw = () => {
    if (!sess) return;
    tTime.textContent = Math.max(0, sess.remaining);
    tPhase.textContent = t(sess.phase, {}, lang);
    ring.style.strokeDashoffset = (RING_C * (1 - Math.max(0, sess.remaining) / Math.max(1, sess.total))).toFixed(1);
  };
  const setExUi = () => {
    const ex = sess.list[sess.idx];
    sessEx.textContent = ex.emoji + " " + exName(ex, lang);
    setPill.textContent = sess.set;
    sess.workSec = workSeconds(ex, sess.vol);
    sess.reps = 0; repsVal.textContent = "0";
  };
  const finishSession = () => {
    sess.finished = true;
    stopSessTimer();
    const s = S();
    const minutes = Math.max(1, Math.round((Date.now() - sess.t0 - sess.pausedMs) / 60000));
    store.set({ sessions: [...s.sessions, {
      date: new Date().toISOString(), pathId: s.plan?.pathId || null,
      exerciseIds: [...new Set(sess.doneIds)], sets: sess.setsDone,
      minutes, kcal: Math.round(sess.kcal), pain: false,
    }] });
    const adh = computeAdherence();
    if (adh.target > 0 && adh.done >= adh.target) {
      store.set({ assessment: { ...S().assessment, pending: true } });
    }
    modal(`
      <div style="text-align:center">
        <div style="font-size:3rem">🎉</div>
        <h3 style="margin:6px 0 2px">${esc(t("sessionComplete", {}, lang))}</h3>
        <p class="muted" style="margin-bottom:14px">${esc(t("sessionSummary", {}, lang))}</p>
        <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px">
          <div class="stat"><div class="big-num">${sess.setsDone}</div><div class="lbl">${esc(t("setsDone", {}, lang))}</div></div>
          <div class="stat"><div class="big-num">${minutes}</div><div class="lbl">${esc(t("totalMinutes", {}, lang))}</div></div>
          <div class="stat"><div class="big-num">${Math.round(sess.kcal)}</div><div class="lbl">${esc(t("kcal", { n: "" }, lang))}</div></div>
        </div>
        <button class="btn btn-primary btn-block" id="done-ok">${esc(t("done", {}, lang))} ✓</button>
      </div>`,
      m => m.querySelector("#done-ok").addEventListener("click", () => { closeModal(); sess = null; nav("home"); }));
  };
  const advance = (count) => {
    if (!sess || sess.finished) return;
    const ex = sess.list[sess.idx];
    if (sess.phase === "prepare") {
      sess.phase = "work"; sess.total = sess.workSec; sess.remaining = sess.workSec;
    } else if (sess.phase === "work") {
      if (count) { sess.setsDone++; sess.kcal += ex.kcal; sess.doneIds.push(ex.id); }
      if (sess.set < ex.sets) {
        const r = Math.max(5, ex.restSec + sess.restAdj);
        sess.phase = "rest"; sess.total = r; sess.remaining = r;
      } else if (sess.idx < sess.list.length - 1) {
        sess.idx++; sess.set = 1; setExUi();
        sess.phase = "prepare"; sess.total = 5; sess.remaining = 5;
      } else return finishSession();
    } else {
      sess.set++; sess.phase = "work"; sess.total = sess.workSec; sess.remaining = sess.workSec;
    }
    draw();
  };

  sessTimer = setInterval(() => {
    if (!sess || sess.paused || sess.finished) return;
    sess.remaining--;
    if (sess.remaining <= 0) advance(true); else draw();
  }, 1000);
  draw();

  $("#sess-pause").addEventListener("click", () => {
    sess.paused = !sess.paused;
    if (sess.paused) sess.pauseAt = Date.now();
    else if (sess.pauseAt) { sess.pausedMs += Date.now() - sess.pauseAt; sess.pauseAt = null; }
    $("#sess-pause").innerHTML = sess.paused ? `▶ ${esc(t("resume", {}, lang))}` : `⏸ ${esc(t("pause", {}, lang))}`;
  });
  $("#sess-skip").addEventListener("click", () => advance(false));
  $("#reps-plus").addEventListener("click", () => { sess.reps++; repsVal.textContent = sess.reps; });
  $("#reps-minus").addEventListener("click", () => { sess.reps = Math.max(0, sess.reps - 1); repsVal.textContent = sess.reps; });

  $("#sess-swap").addEventListener("click", () => {
    const ex = sess.list[sess.idx];
    const s = S();
    const alts = [];
    if (ex.altEasier) alts.push(getEx(ex.altEasier));
    if (ex.altHarder) alts.push(getEx(ex.altHarder));
    (s.plan?.exerciseIds || []).map(getEx).forEach(e => { if (e && e.id !== ex.id) alts.push(e); });
    const uniq = alts.filter((a, i) => a && alts.findIndex(x => x?.id === a.id) === i);
    if (!uniq.length) { toast(t("noResults", {}, lang)); return; }
    modal(`
      <h3 style="margin-bottom:12px">🔄 ${esc(t("swap", {}, lang))}</h3>
      <div class="grid" style="gap:8px">
        ${uniq.map(a => `<button class="row-item hover" data-swap="${a.id}">
          <span class="row-icon">${a.emoji}</span>
          <span class="row-body"><span class="row-title">${esc(exName(a, lang))}</span>
          <span class="row-sub">${esc(t("level" + a.level[0].toUpperCase() + a.level.slice(1), {}, lang))} · ${a.sets}×${a.reps}</span></span>
        </button>`).join("")}
      </div>`,
      m => m.querySelectorAll("[data-swap]").forEach(b => b.addEventListener("click", () => {
        const ne = getEx(b.dataset.swap);
        if (ne && sess && !sess.finished) {
          sess.list[sess.idx] = ne;
          sess.workSec = workSeconds(ne, sess.vol);
          setExUi();
          toast(t("replaced", {}, lang), "success");
        }
        closeModal();
      })));
  });

  $("#sess-pain").addEventListener("click", () => {
    modal(`
      <h3 style="margin-bottom:8px">🚨 ${esc(t("painButton", {}, lang))}</h3>
      <p class="muted" style="line-height:1.8;margin-bottom:14px">${esc(t("painConfirm", {}, lang))}</p>
      <div class="modal-actions">
        <button class="btn btn-outline" id="pain-no">${esc(t("cancel", {}, lang))}</button>
        <button class="btn btn-danger" id="pain-yes">${esc(t("confirm", {}, lang))}</button>
      </div>`,
      m => {
        m.querySelector("#pain-no").addEventListener("click", closeModal);
        m.querySelector("#pain-yes").addEventListener("click", () => {
          closeModal();
          if (sess) { sess.finished = true; sess.pain = true; }
          stopSessTimer();
          const ex = sess?.list[sess.idx];
          const easier = ex?.altEasier ? getEx(ex.altEasier) : null;
          modal(`
            <h3 style="margin-bottom:8px">🛑 ${esc(t("painSafety", {}, lang))}</h3>
            <div class="danger-box" style="margin-bottom:12px">${esc(t("notMedicalAdvice", {}, lang))}</div>
            ${easier ? `<div class="card" style="margin-bottom:12px"><p class="pill green">🌱 ${esc(t("easierAlt", {}, lang))}</p>
              <h4 style="margin-top:8px">${easier.emoji} ${esc(exName(easier, lang))}</h4></div>` : ""}
            <button class="btn btn-primary btn-block" id="pain-done">${esc(t("done", {}, lang))}</button>`,
            m2 => m2.querySelector("#pain-done").addEventListener("click", () => { closeModal(); sess = null; nav("home"); }));
        });
      });
  });

  $("#sess-exit").addEventListener("click", () => {
    modal(`
      <h3 style="margin-bottom:8px">${esc(t("exitSession", {}, lang))}</h3>
      <p class="muted" style="margin-bottom:14px">${esc(t("confirmExit", {}, lang))}</p>
      <div class="modal-actions">
        <button class="btn btn-outline" id="exit-no">${esc(t("cancel", {}, lang))}</button>
        <button class="btn btn-danger" id="exit-yes">${esc(t("confirm", {}, lang))}</button>
      </div>`,
      m => {
        m.querySelector("#exit-no").addEventListener("click", closeModal);
        m.querySelector("#exit-yes").addEventListener("click", () => { closeModal(); stopSessTimer(); sess = null; nav("home"); });
      });
  });
}

/* ---------- 9. Progress ---------- */
function progressView() {
  const lang = S().lang || "ar";
  const s = S();
  if (!s.onboarded) { setTimeout(() => nav("onboarding"), 0); return ""; }
  const adh = computeAdherence();
  const streak = streakDays();
  const totalMin = s.sessions.reduce((a, x) => a + (x.minutes || 0), 0);
  const lastW = s.weights.length ? s.weights[s.weights.length - 1].kg : (s.profile.weight || null);
  const lastM = s.measurements.length ? s.measurements[s.measurements.length - 1] : null;
  const bars = [], labels = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const iso = todayISO(d);
    bars.push(s.sessions.filter(x => x.date.slice(0, 10) === iso).length);
    labels.push(d.getDate() + "/" + (d.getMonth() + 1));
  }
  return shell("progress", `
    <div class="page-head"><div>
      <h2 class="page-title">${esc(t("progressTitle", {}, lang))}</h2>
      <p class="page-sub">${esc(t("consistency", {}, lang))}</p>
    </div></div>
    <div class="grid cols-2 three" style="margin-bottom:16px">
      <div class="stat card"><div class="big-num">${streak}</div><div class="lbl">🔥 ${esc(t("streakDays", {}, lang))}</div></div>
      <div class="stat card"><div class="big-num">${adh.pct}%</div><div class="lbl">🎯 ${esc(t("adherence", {}, lang))}</div></div>
      <div class="stat card"><div class="big-num">${s.sessions.length}</div><div class="lbl">🏋️ ${esc(t("workoutsCompleted", { n: s.sessions.length }, lang))}</div></div>
      <div class="stat card"><div class="big-num">${totalMin}</div><div class="lbl">⏱ ${esc(t("totalMinutes", {}, lang))}</div></div>
    </div>
    <div class="card" style="margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <h3 style="font-size:.98rem">⚖️ ${esc(t("weightLog", {}, lang))}</h3>
        ${lastW ? `<span class="pill">${lastW} kg</span>` : ""}
      </div>
      <canvas id="weight-chart" class="chart-box"></canvas>
      ${s.weights.length < 2 ? `<p class="muted" style="text-align:center;font-size:.85rem">${esc(t("noData", {}, lang))}</p>` : ""}
      <div class="field" style="margin-top:12px"><label>${esc(t("weightKg", {}, lang))}</label>
        <div style="display:flex;gap:8px">
          <input class="input" id="w-input" type="number" step="0.1" min="30" max="250" placeholder="${lastW ?? 70}" />
          <button class="btn btn-primary btn-sm" id="w-add">${esc(t("add", {}, lang))}</button>
        </div>
      </div>
      <p class="hint">${esc(t("weightTrend", {}, lang))}</p>
    </div>
    <div class="card" style="margin-bottom:14px">
      <h3 style="font-size:.98rem;margin-bottom:10px">📏 ${esc(t("measurements", {}, lang))}</h3>
      <div class="grid cols-2" style="gap:8px">
        ${[["waist", lastM?.waist], ["hips", lastM?.hips], ["chest", lastM?.chest], ["arms", lastM?.arms]].map(([k, v]) => `
          <div class="field"><label>${esc(t(k, {}, lang))} (cm)</label>
            <input class="input m-input" data-m="${k}" type="number" step="0.5" min="20" max="200" placeholder="${v ?? ""}" /></div>`).join("")}
      </div>
      <button class="btn btn-outline btn-block" id="m-add" style="margin-top:10px">${esc(t("addMeasurement", {}, lang))}</button>
    </div>
    <div class="card" style="margin-bottom:14px">
      <h3 style="font-size:.98rem;margin-bottom:10px">📊 ${esc(t("consistency", {}, lang))}</h3>
      <canvas id="week-chart" class="chart-box"></canvas>
    </div>
    <h3 class="section-title">${esc(t("history", {}, lang))}</h3>
    <div class="card" style="margin-bottom:14px">
      ${s.sessions.length ? [...s.sessions].reverse().slice(0, 8).map(x => `
        <div class="row-item">
          <span class="row-icon">🏋️</span>
          <div class="row-body">
            <div class="row-title">${esc(new Date(x.date).toLocaleDateString(lang))}</div>
            <div class="row-sub">${x.sets} ${esc(t("sets", {}, lang))} · ${x.minutes ?? 0} ${esc(t("min", {}, lang))} · ${x.kcal ?? 0} ${esc(t("kcal", { n: "" }, lang))}</div>
          </div>
          ${x.pain ? `<span class="pill warn">🚨</span>` : `<span class="pill green">✓</span>`}
        </div>`).join("")
      : `<p class="muted">${esc(t("noData", {}, lang))}</p>`}
    </div>
    <h3 class="section-title">${esc(t("achievements", {}, lang))}</h3>
    <div class="grid cols-2 three">
      ${achievements().map(a => `
        <div class="card hover ${a.unlocked ? "" : "badge-lock"}" style="text-align:center">
          <div style="font-size:2rem">${a.icon}</div>
          <div class="muted" style="margin-top:6px;font-size:.78rem">${a.unlocked ? a.need + " × " + esc(t("sessionTitle", {}, lang)) : esc(t("locked", {}, lang)) + " · " + a.need}</div>
        </div>`).join("")}
    </div>
    <div style="height:8px"></div>
  `);
}

function progressAfter(root) {
  const lang = S().lang || "ar";
  const s = S();
  const wc = root.querySelector("#weight-chart");
  if (wc) {
    const series = s.weights.map(w => ({ v: w.kg, d: w.date }));
    if (series.length === 1) series.unshift({ v: s.profile.weight || series[0].v, d: series[0].d });
    drawLineChart(wc, series);
  }
  const bc = root.querySelector("#week-chart");
  if (bc) {
    const bars = [], labels = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const iso = todayISO(d);
      bars.push(s.sessions.filter(x => x.date.slice(0, 10) === iso).length);
      labels.push(d.getDate() + "/" + (d.getMonth() + 1));
    }
    drawBarChart(bc, bars, labels);
  }
  root.querySelector("#w-add")?.addEventListener("click", () => {
    const inp = root.querySelector("#w-input");
    const kg = parseFloat(inp.value);
    if (!kg || kg < 30 || kg > 250) { toast(t("requiredField", {}, lang), "warn"); return; }
    if (S().consent !== true) { toast(t("consentNotGranted", {}, lang), "warn"); return; }
    store.set({ weights: [...S().weights, { date: todayISO(), kg }] });
    toast(t("saved", {}, lang), "success");
    render();
  });
  root.querySelector("#m-add")?.addEventListener("click", () => {
    const vals = {};
    let any = false;
    root.querySelectorAll(".m-input").forEach(i => {
      const v = parseFloat(i.value);
      if (v) { vals[i.dataset.m] = v; any = true; }
    });
    if (!any) { toast(t("requiredField", {}, lang), "warn"); return; }
    if (S().consent !== true) { toast(t("consentNotGranted", {}, lang), "warn"); return; }
    store.set({ measurements: [...S().measurements, { date: todayISO(), ...vals }] });
    toast(t("saved", {}, lang), "success");
    render();
  });
}

/* ---------- 10. Weekly assessment ---------- */
function assessmentView() {
  const lang = S().lang || "ar";
  const s = S();
  if (!s.onboarded || !s.plan) { setTimeout(() => nav("home"), 0); return ""; }
  const res = weeklyAssessment();
  if (!res) { setTimeout(() => nav("home"), 0); return ""; }
  return shell("home", `
    <button class="btn btn-outline btn-sm" style="margin-bottom:14px" data-nav="home">← ${esc(t("myPath", {}, lang))}</button>
    <div class="page-head"><div>
      <h2 class="page-title">🧠 ${esc(t("assessmentTitle", {}, lang))}</h2>
      <p class="page-sub">${esc(t("sessionsThisWeek", { n: res.done, t: res.target }, lang))}</p>
    </div></div>
    <div class="card" style="margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <b>${esc(t("adherence", {}, lang))}</b><span class="pill">${res.adherence}%</span>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, res.adherence)}%"></div></div>
    </div>
    <div class="card" style="margin-bottom:14px">
      <h3 style="font-size:.98rem;margin-bottom:10px">⚙️ ${esc(t("changesProposed", {}, lang))}</h3>
      ${res.changes.length
        ? `<div class="grid" style="gap:8px">${res.changes.map(c => `
            <div class="row-item"><span class="row-icon">✨</span>
            <div class="row-body"><div class="row-sub" style="line-height:1.7">${esc(t(c.key, c.vars, lang))}</div></div></div>`).join("")}</div>`
        : `<p class="muted">${esc(t("noChanges", {}, lang))}</p>`}
      <p class="hint" style="margin-top:10px">${esc(t("assessExplain", {}, lang))}</p>
    </div>
    <div class="grid" style="gap:10px">
      <button class="btn btn-primary btn-block" id="as-apply" ${res.changes.length ? "" : "disabled"}>✓ ${esc(t("applyChanges", {}, lang))}</button>
      <button class="btn btn-outline btn-block" id="as-keep">${esc(t("keepPlan", {}, lang))}</button>
      <button class="btn btn-ghost btn-block" id="as-undo" ${s.planHistory.length ? "" : "disabled"}>↩ ${esc(t("undoLast", {}, lang))}</button>
    </div>
    <p class="fine-print" style="margin-top:12px;text-align:center">${esc(t("changeUndoneHint", {}, lang))}</p>
  `);
}

function assessmentAfter(root) {
  const lang = S().lang || "ar";
  const apply = () => {
    const s = S();
    const res = weeklyAssessment();
    if (!res || !res.changes.length) return;
    let plan = { ...s.plan, exerciseIds: [...s.plan.exerciseIds] };
    for (const c of res.changes) plan = c.apply(plan);
    plan.week = (plan.week || 1) + 1;
    store.set({
      planHistory: [...s.planHistory, s.plan],
      plan,
      assessment: { lastDone: todayISO(), pending: false },
    });
    toast(t("saved", {}, lang), "success");
    render();
  };
  root.querySelector("#as-apply").addEventListener("click", apply);
  root.querySelector("#as-keep").addEventListener("click", () => {
    store.set({ assessment: { lastDone: todayISO(), pending: false } });
    toast(t("saved", {}, lang), "success");
    nav("home");
  });
  root.querySelector("#as-undo").addEventListener("click", () => {
    const s = S();
    if (!s.planHistory.length) return;
    const hist = [...s.planHistory];
    const prev = hist.pop();
    store.set({ plan: prev, planHistory: hist });
    toast(t("undone", {}, lang), "success");
    render();
  });
}

/* ---------- 11. Nutrition ---------- */
function nutritionView() {
  const lang = S().lang || "ar";
  const s = S();
  const water = s.water.date === todayISO() ? s.water.count : 0;
  const p = s.profile || {};
  let suggestion = "";
  if (s.consent === true && p.weight && p.height && p.age) {
    const base = 10 * p.weight + 6.25 * p.height - 5 * p.age;
    const bmr = p.gender === "female" ? base - 161 : p.gender === "male" ? base + 5 : base - 78;
    suggestion = Math.round(bmr * 1.4);
  }
  return shell("nutrition", `
    <div class="page-head"><div>
      <h2 class="page-title">🥗 ${esc(t("nutritionTitle", {}, lang))}</h2>
      <p class="page-sub">${esc(t("goalsOptional", {}, lang))}</p>
    </div></div>
    <h3 class="section-title">${esc(t("mealsTitle", {}, lang))}</h3>
    <div class="grid cols-2">
      ${MEALS.map(m => `
        <div class="card hover">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
            <span class="row-icon">${m.emoji}</span>
            <div><div class="row-title">${esc(m.name[lang] || m.name.en)}</div>
            <div class="row-sub">🔥 ${m.kcal} ${esc(t("kcal", { n: "" }, lang))} · 💪 ${m.protein}g</div></div>
          </div>
          <p class="muted" style="font-size:.85rem;line-height:1.7;margin-bottom:10px">${esc(m.ingredients[lang] || m.ingredients.en)}</p>
          <button class="btn btn-outline btn-sm btn-block" data-meal="${m.id}">🛒 ${esc(t("addToList", {}, lang))}</button>
        </div>`).join("")}
    </div>
    <h3 class="section-title">💧 ${esc(t("water", {}, lang))}</h3>
    <div class="card" style="margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <b>${esc(t("glassesToday", { n: water }, lang))}</b>
        <button class="btn btn-primary btn-sm" id="water-add">+ ${esc(t("addGlass", {}, lang))}</button>
      </div>
      <div class="water-glasses">
        ${Array.from({ length: 8 }, (_, i) => `<button data-glass="${i + 1}" class="${i < water ? "on" : ""}">🥛</button>`).join("")}
      </div>
    </div>
    <h3 class="section-title">🎯 ${esc(t("calorieGoal", {}, lang))}</h3>
    <div class="card" style="margin-bottom:14px">
      <label class="set-row" style="cursor:pointer">
        <span class="set-label">${esc(t("enableGoals", {}, lang))}</span>
        <span class="switch"><input type="checkbox" id="goals-on" ${s.goals?.enabled ? "checked" : ""} /><span class="knob"></span></span>
      </label>
      <div class="grid cols-2" style="gap:8px;margin-top:10px">
        <div class="field"><label>${esc(t("targetCalories", {}, lang))}</label>
          <input class="input" id="goal-kcal" type="number" min="1000" max="6000" value="${s.goals?.calories ?? suggestion ?? 2200}" ${s.goals?.enabled ? "" : "disabled"} /></div>
        <div class="field"><label>${esc(t("proteinGoal", {}, lang))} (g)</label>
          <input class="input" id="goal-protein" type="number" min="20" max="300" value="${s.goals?.protein ?? Math.round((p.weight || 70) * 1.4)}" ${s.goals?.enabled ? "" : "disabled"} /></div>
      </div>
      ${suggestion ? `<p class="hint">💡 ${esc(t("targetCalories", {}, lang))}: ~${suggestion} ${esc(t("kcal", { n: "" }, lang))}</p>` : ""}
      <button class="btn btn-primary btn-block" id="goals-save">${esc(t("setGoals", {}, lang))}</button>
    </div>
    <h3 class="section-title">🛒 ${esc(t("shoppingList", {}, lang))}</h3>
    <div class="card">
      ${s.shopping.length ? `
        ${s.shopping.map((it, i) => `<div class="row-item"><span class="row-icon">🛒</span>
          <div class="row-body"><div class="row-title">${esc(it)}</div></div>
          <button class="icon-btn" data-shop-del="${i}">✕</button></div>`).join("")}
        <button class="btn btn-ghost btn-sm" id="shop-clear" style="margin-top:8px">🗑 ${esc(t("clearList", {}, lang))}</button>`
      : `<p class="muted">${esc(t("listEmpty", {}, lang))}</p>`}
    </div>
    <div style="height:8px"></div>
  `);
}

function nutritionAfter(root) {
  const lang = S().lang || "ar";
  const setWater = (n) => {
    store.set({ water: { date: todayISO(), count: Math.max(0, Math.min(8, n)) } });
    render();
  };
  root.querySelectorAll("[data-glass]").forEach(b =>
    b.addEventListener("click", () => setWater(+b.dataset.glass === (S().water.date === todayISO() ? S().water.count : 0) ? +b.dataset.glass - 1 : +b.dataset.glass)));
  root.querySelector("#water-add").addEventListener("click", () => {
    const cur = S().water.date === todayISO() ? S().water.count : 0;
    setWater(cur + 1);
  });
  root.querySelectorAll("[data-meal]").forEach(b => b.addEventListener("click", () => {
    const meal = MEALS.find(m => m.id === b.dataset.meal);
    if (!meal) return;
    const name = meal.name[S().lang] || meal.name.en;
    store.set({ shopping: [...S().shopping, name] });
    toast(t("addedToList", {}, lang), "success");
    render();
  }));
  root.querySelectorAll("[data-shop-del]").forEach(b => b.addEventListener("click", () => {
    const list = [...S().shopping];
    list.splice(+b.dataset.shopDel, 1);
    store.set({ shopping: list });
    render();
  }));
  root.querySelector("#shop-clear")?.addEventListener("click", () => { store.set({ shopping: [] }); render(); });
  root.querySelector("#goals-on").addEventListener("change", (e) => {
    root.querySelector("#goal-kcal").disabled = !e.target.checked;
    root.querySelector("#goal-protein").disabled = !e.target.checked;
  });
  root.querySelector("#goals-save").addEventListener("click", () => {
    const enabled = root.querySelector("#goals-on").checked;
    const calories = parseInt(root.querySelector("#goal-kcal").value, 10) || null;
    const protein = parseInt(root.querySelector("#goal-protein").value, 10) || null;
    store.set({ goals: { enabled, calories, protein } });
    toast(t("saved", {}, lang), "success");
  });
}

/* ---------- 12. Settings ---------- */
function settingsView() {
  const lang = S().lang || "ar";
  const s = S();
  const r = s.reminders;
  const langLabel = (LANGS.find(l => l.code === (s.lang || "ar")) || {}).label || "";
  return shell("settings", `
    <div class="page-head"><div>
      <h2 class="page-title">⚙️ ${esc(t("settingsTitle", {}, lang))}</h2>
    </div></div>
    <div class="card" style="margin-bottom:14px">
      <h3 style="font-size:.98rem;margin-bottom:10px">👤 ${esc(t("account", {}, lang))}</h3>
      <div class="row-item"><span class="row-icon">📧</span>
        <div class="row-body"><div class="row-title">${esc(s.user?.name || "—")}</div>
        <div class="row-sub">${esc(s.user?.email || "")} · ${esc(s.user?.provider || "")}</div></div></div>
      <button class="btn btn-outline btn-sm" id="st-logout" style="margin-top:10px">🚪 ${esc(t("logout", {}, lang))}</button>
    </div>
    <div class="card" style="margin-bottom:14px">
      <button class="set-row hover" data-action="open-lang" style="width:100%">
        <span class="set-label">🌐 ${esc(t("language", {}, lang))}</span>
        <span class="pill">${esc(langLabel)}</span>
      </button>
      <button class="set-row hover" data-action="toggle-theme" style="width:100%">
        <span class="set-label">🌙 ${esc(t("darkMode", {}, lang))}</span>
        <span class="pill">${s.theme === "dark" ? "ON" : "OFF"}</span>
      </button>
    </div>
    <div class="card" style="margin-bottom:14px">
      <h3 style="font-size:.98rem;margin-bottom:6px">⏰ ${esc(t("notifications", {}, lang))}</h3>
      <p class="hint" style="margin-bottom:8px">😴 ${esc(t("quietHours", {}, lang))}</p>
      <label class="set-row" style="cursor:pointer">
        <span class="set-label">${esc(t("dailyReminder", {}, lang))}</span>
        <span class="switch"><input type="checkbox" id="rm-daily" ${r.daily ? "checked" : ""} /><span class="knob"></span></span>
      </label>
      <div class="field"><label>${esc(t("reminderTime", {}, lang))}</label>
        <input class="input" id="rm-time" type="time" value="${esc(r.dailyTime)}" /></div>
      <label class="set-row" style="cursor:pointer">
        <span class="set-label">🤸 ${esc(t("warmupReminder", {}, lang))}</span>
        <span class="switch"><input type="checkbox" id="rm-warmup" ${r.warmup ? "checked" : ""} /><span class="knob"></span></span>
      </label>
      <label class="set-row" style="cursor:pointer">
        <span class="set-label">🧠 ${esc(t("weeklyReminder", {}, lang))}</span>
        <span class="switch"><input type="checkbox" id="rm-weekly" ${r.weekly ? "checked" : ""} /><span class="knob"></span></span>
      </label>
      <div class="grid cols-2" style="gap:8px;margin-top:8px">
        <div class="field"><label>😴 ${esc(t("quietFrom", {}, lang))}</label>
          <input class="input" id="rm-qfrom" type="time" value="${esc(r.quietFrom)}" /></div>
        <div class="field"><label>😴 ${esc(t("quietTo", {}, lang))}</label>
          <input class="input" id="rm-qto" type="time" value="${esc(r.quietTo)}" /></div>
      </div>
    </div>
    <div class="card" style="margin-bottom:14px">
      <h3 style="font-size:.98rem;margin-bottom:10px">🔒 ${esc(t("healthDataSection", {}, lang))}</h3>
      <p class="hint" style="margin-bottom:10px">${esc(t("healthConsentText", {}, lang))}</p>
      <p style="margin-bottom:12px">
        <span class="pill ${s.consent === true ? "green" : "warn"}">${esc(s.consent === true ? t("consentGranted", {}, lang) : t("consentNotGranted", {}, lang))}</span>
      </p>
      <div class="grid" style="gap:8px">
        ${s.consent === true
          ? `<button class="btn btn-outline btn-block" id="pr-revoke">🚫 ${esc(t("revokeConsent", {}, lang))}</button>`
          : `<button class="btn btn-primary btn-block" id="pr-grant">✅ ${esc(t("grantConsent", {}, lang))}</button>`}
        <button class="btn btn-outline btn-block" data-nav="onboarding">✏️ ${esc(t("editHealthData", {}, lang))}</button>
        <button class="btn btn-danger btn-block" id="pr-delete">🗑 ${esc(t("deleteHealthData", {}, lang))}</button>
      </div>
    </div>
    <div class="card" style="margin-bottom:14px">
      <button class="set-row hover" data-nav="subscribe" style="width:100%">
        <span class="set-label">💎 ${esc(t("subscription", {}, lang))}</span><span>→</span>
      </button>
      <button class="set-row hover" data-nav="legal/terms" style="width:100%">
        <span class="set-label">📜 ${esc(t("terms", {}, lang))}</span><span>→</span>
      </button>
      <button class="set-row hover" data-nav="legal/privacy" style="width:100%">
        <span class="set-label">🔒 ${esc(t("privacyPolicy", {}, lang))}</span><span>→</span>
      </button>
      <button class="set-row hover" data-nav="legal/disclaimer" style="width:100%">
        <span class="set-label">⚕️ ${esc(t("notMedicalAdvice", {}, lang))}</span><span>→</span>
      </button>
    </div>
    <button class="btn btn-danger btn-block" id="st-delete" style="margin-bottom:20px">🗑 ${esc(t("deleteAccount", {}, lang))}</button>
  `);
}

function settingsAfter(root) {
  const lang = S().lang || "ar";
  const saveReminders = (patch) => {
    store.set({ reminders: { ...S().reminders, ...patch } });
  };
  root.querySelector("#rm-daily").addEventListener("change", (e) => {
    if (e.target.checked && "Notification" in window && Notification.permission !== "granted") {
      try {
        Notification.requestPermission().then(p => {
          if (p !== "granted") {
            e.target.checked = false;
            saveReminders({ daily: false });
            toast(t("permsDenied", {}, lang), "warn");
            render();
          } else {
            saveReminders({ daily: true });
            toast(t("notifOn", {}, lang), "success");
          }
        }).catch(() => saveReminders({ daily: true }));
      } catch { saveReminders({ daily: true }); }
    } else {
      saveReminders({ daily: e.target.checked });
      if (e.target.checked) toast(t("notifOn", {}, lang), "success");
    }
  });
  root.querySelector("#rm-time").addEventListener("change", e => saveReminders({ dailyTime: e.target.value || "18:00" }));
  root.querySelector("#rm-warmup").addEventListener("change", e => saveReminders({ warmup: e.target.checked }));
  root.querySelector("#rm-weekly").addEventListener("change", e => saveReminders({ weekly: e.target.checked }));
  root.querySelector("#rm-qfrom").addEventListener("change", e => saveReminders({ quietFrom: e.target.value || "22:00" }));
  root.querySelector("#rm-qto").addEventListener("change", e => saveReminders({ quietTo: e.target.value || "07:00" }));

  root.querySelector("#st-logout").addEventListener("click", () => {
    store.set({ user: null, onboarded: false });
    nav("welcome");
  });
  root.querySelector("#pr-grant")?.addEventListener("click", () => {
    store.set({ consent: true });
    toast(t("consentGranted", {}, lang), "success");
    render();
  });
  root.querySelector("#pr-revoke")?.addEventListener("click", () => {
    modal(`
      <h3 style="margin-bottom:8px">${esc(t("revokeConsent", {}, lang))}</h3>
      <p class="muted" style="margin-bottom:14px">${esc(t("healthConsentText", {}, lang))}</p>
      <div class="modal-actions">
        <button class="btn btn-outline" id="rv-no">${esc(t("cancel", {}, lang))}</button>
        <button class="btn btn-danger" id="rv-yes">${esc(t("confirm", {}, lang))}</button>
      </div>`,
      m => {
        m.querySelector("#rv-no").addEventListener("click", closeModal);
        m.querySelector("#rv-yes").addEventListener("click", () => {
          closeModal();
          store.wipeHealth();
          toast(t("healthDeleted", {}, lang), "success");
          render();
        });
      });
  });
  root.querySelector("#pr-delete").addEventListener("click", () => {
    modal(`
      <h3 style="margin-bottom:8px">🗑 ${esc(t("deleteHealthData", {}, lang))}</h3>
      <p class="muted" style="margin-bottom:14px">${esc(t("deleteAccountConfirm", {}, lang))}</p>
      <div class="modal-actions">
        <button class="btn btn-outline" id="dh-no">${esc(t("cancel", {}, lang))}</button>
        <button class="btn btn-danger" id="dh-yes">${esc(t("confirm", {}, lang))}</button>
      </div>`,
      m => {
        m.querySelector("#dh-no").addEventListener("click", closeModal);
        m.querySelector("#dh-yes").addEventListener("click", () => {
          closeModal();
          store.wipeHealth();
          toast(t("healthDeleted", {}, lang), "success");
          render();
        });
      });
  });
  root.querySelector("#st-delete").addEventListener("click", () => {
    modal(`
      <h3 style="margin-bottom:8px">🗑 ${esc(t("deleteAccount", {}, lang))}</h3>
      <div class="danger-box" style="margin-bottom:14px">${esc(t("deleteAccountConfirm", {}, lang))}</div>
      <div class="modal-actions">
        <button class="btn btn-outline" id="da-no">${esc(t("cancel", {}, lang))}</button>
        <button class="btn btn-danger" id="da-yes">${esc(t("deleteLabel", {}, lang))}</button>
      </div>`,
      m => {
        m.querySelector("#da-no").addEventListener("click", closeModal);
        m.querySelector("#da-yes").addEventListener("click", () => {
          closeModal();
          store.reset();
          toast(t("accountDeleted", {}, lang), "success");
          nav("welcome");
        });
      });
  });
}

/* ---------- Subscription ---------- */
function subscribeView() {
  const lang = S().lang || "ar";
  const s = S();
  const premium = s.sub.plan !== "free";
  let trialLeft = null;
  if (s.sub.trialStart) {
    const days = (Date.now() - new Date(s.sub.trialStart).getTime()) / 864e5;
    trialLeft = Math.max(0, 7 - Math.floor(days));
  }
  return shell("subscribe", `
    <div class="page-head"><div>
      <h2 class="page-title">💎 ${esc(t("subscription", {}, lang))}</h2>
      <p class="page-sub">${esc(t("premiumTitle", {}, lang))}</p>
    </div></div>
    <div class="grid cols-2" style="margin-bottom:14px">
      <div class="card ${premium ? "" : "card-3d"}" style="${premium ? "" : "border-color:var(--purple-500)"}">
        <span class="pill">${esc(t("freePlan", {}, lang))}</span>
        <div class="big-num" style="margin:10px 0">0</div>
        <p class="muted" style="font-size:.88rem;line-height:1.7">${esc(t("freeDesc", {}, lang))}</p>
        <p class="hint" style="margin-top:8px">📢 ${esc(t("adsNote", {}, lang))}</p>
        ${!premium ? `<button class="btn btn-outline btn-block" style="margin-top:12px" disabled>✓ ${esc(t("currentPlan", {}, lang))}</button>` : ""}
      </div>
      <div class="card card-3d ${premium ? "" : ""}" style="${premium ? "border-color:var(--green-500)" : ""}">
        <span class="pill green">💎 ${esc(t("premiumPlan", {}, lang))}</span>
        <div class="big-num" style="margin:10px 0">${esc(t("priceMonth", {}, lang))}</div>
        <p class="muted" style="font-size:.88rem;line-height:1.7">${esc(t("premiumDesc", {}, lang))}</p>
        <p class="hint" style="margin-top:8px">🎁 ${esc(t("trial7", {}, lang))}</p>
        ${premium ? `<p style="margin-top:8px"><span class="pill green">✓ ${esc(t("currentPlan", {}, lang))}${trialLeft !== null ? " · " + esc(t("trialActive", {}, lang)) + " (${trialLeft})" : ""}</span></p>` : ""}
      </div>
    </div>
    ${!premium ? `<button class="btn btn-primary btn-block" id="sub-btn" style="margin-bottom:14px">🚀 ${esc(t("startTrial", {}, lang))}</button>` : ""}
    <div class="info-box" style="line-height:1.8">
      💳 ${esc(t("renewInfo", {}, lang))}
    </div>
    <p class="fine-print" style="margin-top:10px">📢 ${esc(t("adsNote", {}, lang))}</p>
  `);
}

function subscribeAfter(root) {
  const lang = S().lang || "ar";
  root.querySelector("#sub-btn")?.addEventListener("click", () => {
    const s = S();
    store.set({ sub: { ...s.sub, plan: "premium", trialStart: todayISO() } });
    toast(t("trialActive", {}, lang), "success");
    render();
  });
}

/* ---------- Legal pages ---------- */
function legalView(page) {
  const lang = S().lang || "ar";
  const titles = { terms: "terms", privacy: "privacyPolicy", disclaimer: "notMedicalAdvice" };
  const key = titles[page] || "terms";
  const paragraph = (k) => `<p style="margin-bottom:12px;line-height:1.9">${esc(t(k, {}, lang))}</p>`;
  return shell("settings", `
    <button class="btn btn-outline btn-sm" style="margin-bottom:14px" data-nav="settings">← ${esc(t("settingsTitle", {}, lang))}</button>
    <h2 class="page-title" style="margin-bottom:14px">${esc(t(key, {}, lang))}</h2>
    <div class="card prose" style="line-height:1.9">
      ${key === "terms" ? paragraph("freeDesc") + paragraph("premiumDesc") + paragraph("renewInfo") + paragraph("trial7") : ""}
      ${key === "privacy" ? paragraph("healthConsentText") + paragraph("adsNote") + paragraph("demoAuthNote") : ""}
      ${key === "notMedicalAdvice" ? paragraph("notMedicalAdvice") + paragraph("painSafety") + paragraph("healthConsentText") : ""}
    </div>
    <div style="height:8px"></div>
  `);
}

/* ---------- AI assistant ---------- */
function assistantView() {
  const lang = S().lang || "ar";
  const s = S();
  if (!s.onboarded || !s.plan) { setTimeout(() => nav("home"), 0); return ""; }
  const chips = [["chipTired", "aiReplyTired"], ["chipNoTime", "aiReplyNoTime"], ["chipSwap", "aiReplySwap"], ["chipHarder", "aiReplyHarder"]];
  return shell("home", `
    <div class="page-head"><div>
      <h2 class="page-title">🤖 ${esc(t("assistantTitle", {}, lang))}</h2>
      <p class="page-sub">${esc(t("assistantIntro", {}, lang))}</p>
    </div></div>
    <div class="chat-wrap" id="chat-wrap">
      ${s.chat.length === 0 ? `<div class="chat-msg ai">${esc(t("assistantIntro", {}, lang))}</div>` : ""}
      ${s.chat.map((m, i) => `
        <div class="chat-msg ${m.role === "user" ? "me" : "ai"}">${esc(m.text)}
          ${m.undo && !m.undone ? `<br><button class="btn btn-outline btn-sm" data-chat-undo="${i}" style="margin-top:8px">↩ ${esc(t("undoLast", {}, lang))}</button>` : ""}
          ${m.undone ? `<br><span class="fine-print">↩ ${esc(t("changeUndoneHint", {}, lang))}</span>` : ""}
        </div>`).join("")}
    </div>
    <div class="chip-row" style="margin:14px 0 10px">
      ${chips.map(([ck]) => `<button class="chip" data-chip="${ck}">${esc(t(ck, {}, lang))}</button>`).join("")}
    </div>
    <button class="btn btn-outline btn-block" id="ai-plan" style="margin-bottom:14px">${s.plan ? "🔄 " + esc(t("regenerate", {}, lang)) : "✨ " + esc(t("generatePlan", {}, lang))}</button>
    <div class="chat-input-row">
      <input class="input" id="chat-input" placeholder="${esc(t("askPlaceholder", {}, lang))}" />
      <button class="btn btn-primary" id="chat-send">➤</button>
    </div>
    <div class="danger-box" style="margin:14px 0 20px">🤖 ${esc(t("aiDisclaimer", {}, lang))}</div>
  `);
}

function assistantAfter(root) {
  const lang = S().lang || "ar";
  const wrap = root.querySelector("#chat-wrap");
  wrap.scrollTop = wrap.scrollHeight;
  const APPLY = {
    aiReplyTired: p => ({ ...p, volume: Math.max(60, (p.volume || 100) - 10) }),
    aiReplyNoTime: p => ({ ...p, daysPerWeek: Math.max(1, p.daysPerWeek - 1) }),
    aiReplySwap: p => {
      const ids = [...p.exerciseIds];
      if (ids.length >= 2) { const tmp = ids[0]; ids[0] = ids[1]; ids[1] = tmp; }
      return { ...p, exerciseIds: ids };
    },
    aiReplyHarder: p => ({ ...p, volume: Math.min(130, (p.volume || 100) + 10) }),
  };
  const send = (text) => {
    if (!text.trim()) return;
    const s = S();
    const reply = assistantReply(text, lang);
    let chat = [...s.chat, { role: "user", text }];
    let undoable = false;
    if (reply.undo && s.plan && APPLY[reply.key]) {
      const applied = APPLY[reply.key]({ ...s.plan, exerciseIds: [...s.plan.exerciseIds] });
      store.set({ planHistory: [...s.planHistory, s.plan], plan: applied });
      undoable = true;
    }
    chat = [...chat, { role: "ai", text: t(reply.key, reply.vars, lang), undo: undoable }];
    store.set({ chat });
    render();
  };
  root.querySelector("#chat-send").addEventListener("click", () => {
    const inp = root.querySelector("#chat-input");
    send(inp.value);
  });
  root.querySelector("#chat-input").addEventListener("keydown", e => {
    if (e.key === "Enter") send(root.querySelector("#chat-input").value);
  });
  root.querySelectorAll("[data-chip]").forEach(b => b.addEventListener("click", () => send(t(b.dataset.chip, {}, lang))));
  root.querySelector("#ai-plan").addEventListener("click", () => {
    const s = S();
    const plan = buildPlan(s.profile);
    store.set({
      planHistory: [...s.planHistory, s.plan],
      plan,
      chat: [...s.chat, { role: "ai", text: t("planReady", {}, lang), undo: true }],
    });
    toast(t("planReady", {}, lang), "success");
    render();
  });
  root.querySelectorAll("[data-chat-undo]").forEach(b => b.addEventListener("click", () => {
    const s = S();
    const idx = +b.dataset.chatUndo;
    if (!s.planHistory.length) return;
    const hist = [...s.planHistory];
    const prev = hist.pop();
    const chat = s.chat.map((m, i) => (i === idx ? { ...m, undone: true, undo: false } : m));
    store.set({ plan: prev, planHistory: hist, chat });
    toast(t("undone", {}, lang), "success");
    render();
  }));
}

/* ---------- Router ---------- */
export function applyLangTheme() {
  const s = store.get();
  const lang = s.lang || "ar";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.body.dataset.theme = s.theme || "light";
}

export function expireTrial() {
  const s = store.get();
  if (s.sub.plan === "premium" && s.sub.trialStart) {
    const days = (Date.now() - new Date(s.sub.trialStart).getTime()) / 864e5;
    if (days >= 7) store.set({ sub: { ...s.sub, plan: "free", trialStart: null } });
  }
}

export function render() {
  stopSessTimer();
  expireTrial();
  applyLangTheme();
  const hash = location.hash.replace(/^#\/?/, "");
  const [route, param] = hash.split("/");
  const s = store.get();
  let html = "", after = null;
  if (!s.lang || route === "welcome" || !route) { html = welcomeView(); after = welcomeAfter; }
  else switch (route) {
    case "login": html = authView(); after = authAfter; break;
    case "onboarding": {
      const step = Math.min(OB_STEPS.length - 1, Math.max(0, parseInt(param, 10) || 0));
      html = onboardingView(step);
      after = r => onboardingAfter(r, step);
      break;
    }
    case "home": html = homeView(); break;
    case "paths": html = pathsView(); after = pathsAfter; break;
    case "library": html = libraryView(); after = libraryAfter; break;
    case "exercise": html = exerciseView(param); after = exerciseAfter; break;
    case "session": html = sessionView(param); after = sessionAfter; break;
    case "progress": html = progressView(); after = progressAfter; break;
    case "assessment": html = assessmentView(); after = assessmentAfter; break;
    case "nutrition": html = nutritionView(); after = nutritionAfter; break;
    case "settings": html = settingsView(); after = settingsAfter; break;
    case "subscribe": html = subscribeView(); after = subscribeAfter; break;
    case "assistant": html = assistantView(); after = assistantAfter; break;
    case "legal": html = legalView(param); break;
    default: html = s.onboarded ? homeView() : welcomeView(); after = s.onboarded ? null : welcomeAfter;
  }
  const root = app();
  root.innerHTML = html;
  if (after) after(root);
  window.scrollTo(0, 0);
}
