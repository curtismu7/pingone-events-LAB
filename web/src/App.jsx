import { useCallback, useEffect, useState } from "react";
import Events from "./components/Events";
import Delivery from "./components/Delivery";
import Forward from "./components/Forward";
import Setup from "./components/Setup";
import DiagramTab from "./components/DiagramTab";
import TalkTrack from "./components/TalkTrack";
import VerifyMark from "./components/VerifyMark.jsx";
import ShelfLink from "./components/ShelfLink.jsx";
import TopMenu, { applyFontSize } from "./top-menu/TopMenu";
import ModeModal from "./mode-modal/ModeModal.jsx";
import { getJson, resetWorkspace, setMode } from "./api";

export const TABS = [
  { id: "events", label: "Events" },
  { id: "delivery", label: "Delivery" },
  { id: "forward", label: "Forward" },
  { id: "pipeline", label: "Pipeline" },
  { id: "setup", label: "Setup" },
  { id: "talk", label: "Talk track" },
];
// The Real-or-mock modal's two lines (shared/mode-modal). Until /api/info answers, and if it fails, the modal shows nothing (mode={null}): the mode is not known.
const MODE_LINES = {
  mock: "Everything here is simulated: synthetic PingOne events, a pretend subscription and a pretend cluster. Nothing is sent to PingOne or to any Elasticsearch or OpenSearch cluster.",
  real: "These are events PingOne delivered to this app's webhook (when PingOne can reach it) plus what you pull read-only from the PingOne API; the scenarios work only in Mock and the diagrams use example values. Forwarding to your cluster stays OFF until you turn it on, and is UNVERIFIED against a live cluster.",
};
const SAY = { events: ["say-first", "receive", "join"], delivery: ["health", "silent"], forward: ["forward", "unverified"], pipeline: ["say-first"], setup: ["pull", "kibana"] };
const THEMES = ["auto", "light", "dark"];

const hashParts = () => {
  const h = window.location.hash.replace("#", "");
  const m = /^scenario-([a-z0-9-]{1,40})$/.exec(h);
  if (m) return { tab: "events", scenario: m[1] };
  return { tab: TABS.some((t) => t.id === h) ? h : "events", scenario: null };
};
const savedTheme = () => { try { const t = window.localStorage.getItem("pev.theme"); return THEMES.includes(t) ? t : "auto"; } catch { return "auto"; } };

export default function App() {
  const [vertical, setVertical] = useState("airlines");
  const [story, setStory] = useState(null);
  const [info, setInfo] = useState(undefined); // undefined = loading, null = failed
  const [error, setError] = useState(null);
  const [tab, setTab] = useState(hashParts().tab);
  const [requested, setRequested] = useState(hashParts().scenario);
  const [presenter, setPresenter] = useState(false);
  const [dataSignal, setDataSignal] = useState(0); // bump = every panel reloads its data
  const [notice, setNotice] = useState("");
  const [theme, setTheme] = useState(savedTheme);
  const [fontStep, setFontStep] = useState(() => { try { const f = window.localStorage.getItem("pev.font"); return ["S", "M", "L"].includes(f) ? f : "M"; } catch { return "M"; } });
  const bump = useCallback(() => setDataSignal((n) => n + 1), []);

  const loadInfo = useCallback(() => getJson("/api/info").then(setInfo, () => setInfo(null)), []);
  useEffect(() => { loadInfo(); }, [loadInfo]);
  useEffect(() => { getJson(`/api/scenarios?vertical=${encodeURIComponent(vertical)}`).then((j) => { setStory(j); setError(null); }, (e) => setError(e.message)); }, [vertical]);
  useEffect(() => {
    const on = () => { const p = hashParts(); setTab(p.tab); setRequested(p.scenario); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "auto") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", theme);
    try { window.localStorage.setItem("pev.theme", theme); } catch { /* storage blocked */ }
  }, [theme]);
  useEffect(() => {
    applyFontSize(fontStep);
    try { window.localStorage.setItem("pev.font", fontStep); } catch { /* storage blocked */ }
  }, [fontStep]);
  const select = useCallback((id) => { setTab(id); setRequested(null); try { window.history.replaceState(null, "", `#${id}`); } catch { /* ignore */ } }, []);
  const pickScenario = useCallback((sid) => { try { window.history.replaceState(null, "", `#scenario-${sid}`); } catch { /* ignore */ } }, []);

  useEffect(() => {
    const on = (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "p" || e.key === "P") setPresenter((v) => !v);
      else if (e.key === "Escape") setPresenter(false);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const reset = useCallback(async () => {
    const ok = await resetWorkspace().catch(() => false);
    bump();
    setNotice(ok ? "Reset: your Mock events, delivery scenario, counters and pretend cluster are back to defaults. Real events are kept." : "Reset failed on the server; the view was reloaded.");
  }, [bump]);

  // Rule 19: switch server-side, then reload every panel's data (no page reload, no restart).
  const switchTo = async (source) => {
    if (info?.mode === source) return;
    const res = await setMode(source).catch(() => ({ ok: false, body: {} }));
    if (!res.ok) { setNotice(res.body?.detail || "Could not switch mode."); return; }
    await loadInfo(); bump();
    setNotice(`Switched to ${source === "real" ? "Real" : "Mock"}: all data reloaded.`);
  };

  const real = info?.mode === "real";
  return (
    <div className={`app${presenter ? " app--presenter" : ""}`}>
      <header className="shell-bar">
        <span className="shell-brand"><img className="shell-logo" src="/ping-logo.png" alt="Ping Identity" width="30" height="30" />PingOne Events Lab <span className="shell-badge" data-testid="mode">{info ? (real ? "Real" : "Mock") : "..."}</span></span>
        <nav className="shell-nav" aria-label="Sections">
          {TABS.map((t) => <a key={t.id} id={`tab-${t.id}`} href={`#${t.id}`} aria-current={tab === t.id ? "page" : undefined} onClick={(e) => { e.preventDefault(); select(t.id); }}>{t.label}</a>)}
        </nav>
        <span className="shell-right">
          <TopMenu
            mode={{ value: info?.mode === "real" ? "real" : "mock", onChange: switchTo, realAvailable: info ? info.realAvailable : null, realHint: info?.realHint }}
            vertical={{ value: vertical, onChange: setVertical, options: story ? story.verticals : ["airlines"] }}
            theme={{ value: theme, onChange: setTheme }}
            fontSize={{ value: fontStep, onChange: setFontStep }}
            present={{ active: presenter, onToggle: () => setPresenter((v) => !v) }}
            talkTrack={{ active: tab === "talk", onToggle: () => select("talk") }}
            help={{ href: "https://github.com/curtismu7/pingone-events-LAB#readme" }}
            version={info?.version || null}
            onReset={reset}
          >
            <ShelfLink />
            <VerifyMark id="pingone-events-lab" />
          </TopMenu>
        </span>
      </header>
      <main>
        <div className="head">
          <div>
            <h1>PingOne Events Lab</h1>
            {!presenter && story && <p className="intro">{story.intro}</p>}
          </div>
          {!presenter && (
            <label className="inline">Vertical{" "}
              <select value={vertical} onChange={(e) => setVertical(e.target.value)}>{(story ? story.verticals : ["airlines"]).map((v) => <option key={v} value={v}>{v}</option>)}</select>
            </label>
          )}
        </div>
        <p className="sr-only" role="status" aria-live="polite" data-testid="status">{notice}</p>
        {notice && !presenter && <p className="muted" data-testid="notice">{notice}</p>}
        {info === null && <p className="app-error" role="alert">Could not read the app&apos;s settings. Is the server running?</p>}
        <div id={`panel-${tab}`} role="region" aria-labelledby={`tab-${tab}`}>
          {error ? <p className="app-error" role="alert">Could not load the lab ({error}). Is the server running?</p> : !story ? <p className="muted">Loading...</p> : (
            <>
              {presenter && tab !== "talk" && (
                <aside className="presenter-say" data-testid="presenter-say" aria-label="Talk track">
                  {story.talkTrack.filter((t) => (SAY[tab] || ["say-first"]).includes(t.id)).map((t) => <p key={t.id}><strong>{t.title}.</strong> {t.say}</p>)}
                </aside>
              )}
              {tab === "events" && <Events key={vertical} story={story} info={info} dataSignal={dataSignal} requestedId={requested} onSelect={pickScenario} onChanged={bump} goTab={select} />}
              {tab === "delivery" && <Delivery story={story} info={info} dataSignal={dataSignal} onChanged={bump} />}
              {tab === "forward" && <Forward story={story} info={info} dataSignal={dataSignal} onChanged={bump} />}
              {tab === "pipeline" && <DiagramTab vertical={vertical} resetSignal={dataSignal} />}
              {tab === "setup" && <Setup story={story} />}
              {tab === "talk" && <TalkTrack talk={story.talkTrack} />}
            </>
          )}
        </div>
      </main>
      <ModeModal mode={info ? (real ? "real" : "mock") : null} lines={MODE_LINES} suppress={info === undefined} storageKey="pev-mode" />
    </div>
  );
}
