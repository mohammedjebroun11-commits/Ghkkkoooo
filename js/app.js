// ============ App bootstrap: router, global delegation, notifications ============
import { t, LANGS } from "./i18n.js";
import { store, todayISO } from "./store.js";
import { toast, modal, closeModal } from "./ui.js";
import { render, applyLangTheme, nav } from "./views.js";

window.addEventListener("hashchange", render);

document.addEventListener("click", (e) => {
  const nv = e.target.closest("[data-nav]");
  if (nv) { e.preventDefault(); nav(nv.dataset.nav); return; }
  const ac = e.target.closest("[data-action]");
  if (ac) handleAction(ac.dataset.action);
});

function handleAction(action) {
  const s = store.get();
  const lang = s.lang || "ar";
  switch (action) {
    case "toggle-theme":
      store.set({ theme: s.theme === "dark" ? "light" : "dark" });
      applyLangTheme();
      render();
      break;
    case "open-lang": openLang(lang); break;
    case "dismiss-ad":
      store.set({ sub: { ...s.sub, adDismissed: true } });
      render();
      break;
    case "assistant": nav("assistant"); break;
    case "subscribe": nav("subscribe"); break;
  }
}

function openLang(lang) {
  const cur = store.get().lang || "ar";
  modal(`
    <h3 style="margin-bottom:12px">🌐 ${t("chooseLanguage", {}, lang)}</h3>
    <div class="lang-grid">
      ${LANGS.map(l => `<button class="lang-btn ${cur === l.code ? "on" : ""}" data-pick-lang="${l.code}">${l.flag} ${l.label}</button>`).join("")}
    </div>`,
    m => m.querySelectorAll("[data-pick-lang]").forEach(b => b.addEventListener("click", () => {
      store.set({ lang: b.dataset.pickLang });
      applyLangTheme();
      closeModal();
      render();
    })));
}

/* ---------- Notification scheduler (no notifications during sleep hours) ---------- */
function inQuietHours(cur, from, to) {
  const toMin = x => { const [h, m] = x.split(":").map(Number); return h * 60 + m; };
  const qf = toMin(from), qt = toMin(to);
  return qf > qt ? (cur >= qf || cur < qt) : (cur >= qf && cur < qt);
}

function checkReminders() {
  const s = store.get();
  if (!s.lang || !s.reminders?.daily) return;
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  const [fh, fm] = (s.reminders.dailyTime || "18:00").split(":").map(Number);
  if (cur !== fh * 60 + fm) return;
  const today = todayISO(now);
  if (s.lastNotified === today) return;
  if (inQuietHours(cur, s.reminders.quietFrom || "22:00", s.reminders.quietTo || "07:00")) return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  let body = t("todayWorkout", {}, s.lang);
  if (s.reminders.warmup) body += " · " + t("warmupReminder", {}, s.lang);
  if (s.reminders.weekly && now.getDay() === 6) body += " · " + t("weeklyReminder", {}, s.lang);
  try {
    new Notification(t("appName", {}, s.lang), { body });
    store.set({ lastNotified: today });
  } catch { /* notification blocked */ }
}

setInterval(checkReminders, 30000);
checkReminders();

if (!location.hash) location.hash = "#/welcome";
render();
