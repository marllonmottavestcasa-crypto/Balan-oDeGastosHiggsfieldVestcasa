import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  BarChart3,
  CalendarDays,
  Check,
  Clock,
  Cloud,
  CloudOff,
  Download,
  Edit3,
  FileText,
  Folder,
  FolderPlus,
  History,
  Image,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Video,
  X,
} from "lucide-react";

const HIGGSFIELD_LOGO =
  "https://cdn.prod.website-files.com/6683d8c62e4e62685a8d91c8/68aeed5167eda64aa0ef6380_Higgsfield%20logo.webp";
const VESTCASA_LOGO = "https://systextil.com.br/wp-content/uploads/2024/07/16.png";

const STORAGE_KEYS = {
  records: "higgsfield_vestcasa_records_v1",
  folders: "higgsfield_vestcasa_project_folders_v1",
  sheetsEndpoint: "higgsfield_vestcasa_google_sheets_endpoint_v1",
};

const SHEETS_ENDPOINT_PLACEHOLDER = "https://script.google.com/macros/s/SEU_WEB_APP_ID/exec";

const statusOptions = ["APROVADO", "TESTE", "REFAÇÃO", "DESCARTADO"];
const mediaOptions = ["VÍDEO", "IMAGEM"];
const videoTools = ["SEEDANCE 2.0", "KLING 3.0", "MARKETING STUDIO"];
const imageModels = ["GPT IMAGE 2", "NANO BANANA"];
const videoQualities = ["720P", "1080P"];
const imageQualities = ["1K", "2K", "4K"];

const emptyRecord = {
  project: "",
  mediaType: "VÍDEO",
  credits: "",
  description: "",
  seconds: "",
  videoTool: "SEEDANCE 2.0",
  videoQuality: "720P",
  imageModel: "GPT IMAGE 2",
  imageQuality: "1K",
};

function nowInfo() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type)?.value;
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  const time = now.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const readable = now.toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  return { date, time, readable };
}

function uid() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadJSON(key, fallback) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return fallback;
    const saved = window.localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function loadText(key, fallback = "") {
  try {
    if (typeof window === "undefined" || !window.localStorage) return fallback;
    return window.localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function sortByLatest(records) {
  return [...records].sort((a, b) => `${b.date || ""}${b.time || ""}${b.createdAt || ""}`.localeCompare(`${a.date || ""}${a.time || ""}${a.createdAt || ""}`));
}

function latestStamp(item) {
  return Date.parse(item?.updatedAt || item?.createdAt || "") || 0;
}

function mergeById(remoteItems = [], localItems = []) {
  const merged = new Map();
  [...remoteItems, ...localItems].filter((item) => item?.id).forEach((item) => {
    const current = merged.get(item.id);
    if (!current || latestStamp(item) >= latestStamp(current)) merged.set(item.id, item);
  });
  return Array.from(merged.values());
}

async function sheetsRequest(endpoint, action, payload = {}) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, ...payload }),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok || data.ok === false) throw new Error(data.error || "Falha ao sincronizar com o Google Sheets.");
  return data;
}

function formatSyncTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function formatDate(date) {
  if (!date) return "SEM DATA";
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

function sumCredits(records) {
  return records.reduce((acc, item) => acc + Number(item.credits || 0), 0);
}

function groupBy(records, key) {
  return records.reduce((acc, item) => {
    const value = item[key] || "NÃO INFORMADO";
    acc[value] = (acc[value] || 0) + Number(item.credits || 0);
    return acc;
  }, {});
}

function startOfWeek(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function inRangeByDateString(itemDate, start, end) {
  const d = new Date(`${itemDate}T00:00:00`);
  return d >= start && d <= end;
}

function Badge({ status = "", onChange }) {
  const map = {
    APROVADO: "border-emerald-400/70 bg-emerald-400/15 text-emerald-200",
    TESTE: "border-cyan-300/60 bg-cyan-300/10 text-cyan-100",
    REFAÇÃO: "border-amber-300/70 bg-amber-300/15 text-amber-100",
    DESCARTADO: "border-red-400/70 bg-red-400/15 text-red-100",
    "": "border-white/20 bg-white/5 text-white/45",
  };
  return (
    <select
      value={status || ""}
      onChange={(e) => onChange?.(e.target.value)}
      className={`rounded-full border px-3 py-1 text-[11px] font-black tracking-[0.18em] outline-none ${map[status || ""]}`}
    >
      <option value="" className="bg-black text-white">
        DEFINIR STATUS
      </option>
      {statusOptions.map((item) => (
        <option key={item} value={item} className="bg-black text-white">
          {item}
        </option>
      ))}
    </select>
  );
}

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-2 text-[11px] font-black tracking-[0.18em] text-white/60">
      {label}
      {children}
    </label>
  );
}

function inputClass() {
  return "w-full rounded-2xl border border-[#00A94F]/30 bg-black/55 px-4 py-3 text-sm font-bold uppercase tracking-[0.08em] text-white outline-none transition placeholder:text-white/25 focus:border-[#00A94F] focus:shadow-[0_0_22px_rgba(0,169,79,0.35)]";
}

function NeonPanel({ children, className = "" }) {
  return (
    <div className={`relative overflow-hidden rounded-[2rem] border border-[#00A94F]/25 bg-black/70 shadow-[0_0_55px_rgba(0,169,79,0.13)] backdrop-blur-xl ${className}`}>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(0,169,79,0.26),transparent_33%),linear-gradient(135deg,rgba(255,255,255,0.08),transparent_35%)]" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

function MatrixBackground() {
  const lines = Array.from({ length: 64 }, (_, i) => `SYS_LOG_${String(i + 1).padStart(2, "0")} :: BALANÇO // HIGGSFIELD // VESTCASA // CREDIT_USAGE_ACTIVE`);
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#030604]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(0,169,79,0.22),transparent_32%),radial-gradient(circle_at_80%_80%,rgba(0,169,79,0.12),transparent_35%)]" />
      <motion.div
        className="absolute inset-0 opacity-[0.16] [background-image:linear-gradient(rgba(0,169,79,.25)_1px,transparent_1px),linear-gradient(90deg,rgba(0,169,79,.25)_1px,transparent_1px)] [background-size:42px_42px]"
        animate={{ backgroundPosition: ["0px 0px", "42px 42px"] }}
        transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
      />
      <div className="absolute -top-[120vh] left-0 flex h-[240vh] w-full justify-around gap-6 opacity-25 blur-[0.2px]">
        {Array.from({ length: 10 }).map((_, col) => (
          <motion.div
            key={col}
            initial={{ y: "0%" }}
            animate={{ y: "50%" }}
            transition={{ duration: 22 + col * 1.4, repeat: Infinity, ease: "linear", repeatType: "loop" }}
            className="flex flex-col gap-4 font-mono text-[10px] font-bold uppercase leading-none tracking-[0.12em] text-[#00A94F]"
          >
            {[...lines, ...lines].map((line, i) => (
              <span key={`${col}-${i}`}>{line}</span>
            ))}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function Header({ setPage }) {
  return (
    <header className="mx-auto flex w-full max-w-7xl flex-col items-center gap-6 px-4 pt-8 text-center">
      <motion.div initial={{ opacity: 0, y: -18 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#00A94F]/40 bg-[#00A94F]/10 px-5 py-2 text-[11px] font-black tracking-[0.3em] text-[#B9FFD7] shadow-[0_0_28px_rgba(0,169,79,0.25)]">
          <Activity size={15} /> SISTEMA DE CONTROLE DE CRÉDITOS
        </div>
        <h1 className="text-4xl font-black uppercase tracking-[0.18em] text-white sm:text-6xl">
          BALANÇO DE GASTOS
        </h1>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex w-full max-w-4xl flex-col items-center justify-center gap-5 rounded-[2rem] border border-white/30 bg-white/[0.08] p-6 shadow-[0_0_60px_rgba(255,255,255,0.10),inset_0_0_40px_rgba(255,255,255,0.05)] backdrop-blur-md sm:flex-row"
      >
        <img src={HIGGSFIELD_LOGO} alt="HIGGSFIELD" className="h-12 object-contain [filter:drop-shadow(0_0_1px_rgba(255,255,255,1))_drop-shadow(1px_0_0_rgba(255,255,255,.95))_drop-shadow(-1px_0_0_rgba(255,255,255,.95))_drop-shadow(0_1px_0_rgba(255,255,255,.95))_drop-shadow(0_-1px_0_rgba(255,255,255,.95))_drop-shadow(0_0_8px_rgba(255,255,255,.25))] sm:h-16" />
        <div className="h-[1px] w-36 bg-[#00A94F]/50 sm:h-16 sm:w-[1px]" />
        <img src={VESTCASA_LOGO} alt="VESTCASA" className="h-14 object-contain [filter:drop-shadow(0_0_1px_rgba(255,255,255,1))_drop-shadow(1px_0_0_rgba(255,255,255,.95))_drop-shadow(-1px_0_0_rgba(255,255,255,.95))_drop-shadow(0_1px_0_rgba(255,255,255,.95))_drop-shadow(0_-1px_0_rgba(255,255,255,.95))_drop-shadow(0_0_8px_rgba(255,255,255,.25))] sm:h-20" />
      </motion.div>

      <nav className="grid w-full max-w-5xl grid-cols-2 gap-3 rounded-[2rem] border border-white/10 bg-black/45 p-2 backdrop-blur-xl md:grid-cols-5">
        {[
          ["DASHBOARD", LayoutDashboard, "dashboard"],
          ["GRÁFICOS", BarChart3, "charts"],
          ["PROJETOS", Folder, "projects"],
          ["HISTÓRICO", History, "history"],
          ["RELATÓRIOS", FileText, "reports"],
        ].map(([label, Icon, page]) => (
          <button
            key={label}
            onClick={() => setPage(page)}
            className="group flex items-center justify-center gap-2 rounded-2xl border border-transparent px-4 py-3 text-[11px] font-black uppercase tracking-[0.18em] text-white/70 transition hover:border-[#00A94F]/50 hover:bg-[#00A94F]/15 hover:text-white"
          >
            <Icon size={16} className="text-[#00A94F]" /> {label}
          </button>
        ))}
      </nav>
    </header>
  );
}

function SheetsConnectionPanel({ endpoint, onSaveEndpoint, onClearEndpoint, syncStatus, lastSyncAt, onSync }) {
  const [draft, setDraft] = useState(endpoint);

  useEffect(() => {
    setDraft(endpoint);
  }, [endpoint]);

  const statusMap = {
    local: { label: "MODO LOCAL", Icon: CloudOff, className: "border-white/20 bg-white/5 text-white/50" },
    loading: { label: "CARREGANDO SHEETS", Icon: RefreshCw, className: "border-cyan-300/40 bg-cyan-300/10 text-cyan-100" },
    saving: { label: "SALVANDO SHEETS", Icon: RefreshCw, className: "border-amber-300/50 bg-amber-300/10 text-amber-100" },
    online: { label: "SHEETS ONLINE", Icon: Cloud, className: "border-[#00A94F]/50 bg-[#00A94F]/15 text-[#B9FFD7]" },
    error: { label: "ERRO NO SHEETS", Icon: CloudOff, className: "border-red-400/50 bg-red-400/10 text-red-100" },
  };
  const current = statusMap[syncStatus] || statusMap.local;
  const StatusIcon = current.Icon;
  const isBusy = syncStatus === "loading" || syncStatus === "saving";
  const hasEndpoint = Boolean(endpoint.trim());

  const saveEndpoint = (event) => {
    event.preventDefault();
    onSaveEndpoint(draft.trim());
  };

  return (
    <NeonPanel className="p-5">
      <form onSubmit={saveEndpoint} className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <Field label="GOOGLE SHEETS WEB APP">
            <input
              className={inputClass()}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={SHEETS_ENDPOINT_PLACEHOLDER}
            />
          </Field>
          <button className="flex h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#00A94F] px-5 text-xs font-black uppercase tracking-[0.16em] text-black shadow-[0_0_28px_rgba(0,169,79,0.35)]">
            <Save size={16} /> SALVAR URL
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3 lg:justify-end">
          <span className={`inline-flex h-[42px] items-center gap-2 rounded-2xl border px-4 text-[10px] font-black uppercase tracking-[0.16em] ${current.className}`}>
            <StatusIcon size={15} className={isBusy ? "animate-spin" : ""} /> {current.label}
          </span>
          {lastSyncAt && <span className="text-[10px] font-black uppercase tracking-[0.16em] text-white/40">ÚLTIMA SINCRONIZAÇÃO {formatSyncTime(lastSyncAt)}</span>}
          <button
            type="button"
            onClick={onSync}
            disabled={!hasEndpoint || isBusy}
            className="inline-flex h-[42px] items-center gap-2 rounded-2xl border border-[#00A94F]/35 bg-[#00A94F]/10 px-4 text-[10px] font-black uppercase tracking-[0.16em] text-[#B9FFD7] transition hover:border-[#00A94F] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RefreshCw size={15} className={isBusy ? "animate-spin" : ""} /> SINCRONIZAR
          </button>
          {hasEndpoint && (
            <button
              type="button"
              onClick={onClearEndpoint}
              className="inline-flex h-[42px] items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 text-[10px] font-black uppercase tracking-[0.16em] text-white/55 transition hover:text-white"
            >
              <CloudOff size={15} /> USAR LOCAL
            </button>
          )}
        </div>
      </form>
    </NeonPanel>
  );
}

function RegisterForm({ onAdd }) {
  const [form, setForm] = useState(emptyRecord);
  const [clock, setClock] = useState(nowInfo());

  useEffect(() => {
    const timer = setInterval(() => setClock(nowInfo()), 1000);
    return () => clearInterval(timer);
  }, []);

  const update = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.project.trim() || !form.credits) return;
    const info = nowInfo();
    onAdd({ ...form, status: "", id: uid(), credits: Number(form.credits), date: info.date, time: info.time, createdAt: new Date().toISOString() });
    setForm(emptyRecord);
  };

  return (
    <NeonPanel className="p-5 md:p-7">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h2 className="flex items-center gap-3 text-2xl font-black uppercase tracking-[0.12em] text-white">
            <Plus className="text-[#00A94F]" /> NOVO REGISTRO
          </h2>
          <p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-white/45">DIA E HORÁRIO ATUALIZADOS AUTOMATICAMENTE</p>
        </div>
        <div className="grid gap-2 rounded-3xl border border-[#00A94F]/25 bg-[#00A94F]/10 px-5 py-4 text-right">
          <span className="flex items-center justify-end gap-2 text-xs font-black uppercase tracking-[0.2em] text-[#B9FFD7]"><CalendarDays size={14} /> {clock.readable}</span>
          <span className="flex items-center justify-end gap-2 text-xl font-black tracking-[0.15em] text-white"><Clock size={17} /> {clock.time}</span>
        </div>
      </div>

      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-3"><Field label="PROJETO">
          <input className={inputClass()} value={form.project} onChange={(e) => update("project", e.target.value.toUpperCase())} placeholder="EX: CAMPANHA COPA" />
        </Field></div>
        <div className="lg:col-span-3"><Field label="MÍDIA"><select className={inputClass()} value={form.mediaType} onChange={(e) => update("mediaType", e.target.value)}>{mediaOptions.map((m) => <option key={m}>{m}</option>)}</select></Field></div>
        <div className="lg:col-span-3"><Field label="CRÉDITOS USADOS"><input className={inputClass()} type="number" min="0" step="0.01" value={form.credits} onChange={(e) => update("credits", e.target.value)} placeholder="0" /></Field></div>

        {form.mediaType === "VÍDEO" ? (
          <>
            <div className="lg:col-span-4"><Field label="FERRAMENTA DE VÍDEO"><select className={inputClass()} value={form.videoTool} onChange={(e) => update("videoTool", e.target.value)}>{videoTools.map((tool) => <option key={tool}>{tool}</option>)}</select></Field></div>
            <div className="lg:col-span-4"><Field label="QUALIDADE"><select className={inputClass()} value={form.videoQuality} onChange={(e) => update("videoQuality", e.target.value)}>{videoQualities.map((q) => <option key={q}>{q}</option>)}</select></Field></div>
            <div className="lg:col-span-4"><Field label="SEGUNDOS UTILIZADOS"><input className={inputClass()} type="number" min="0" value={form.seconds} onChange={(e) => update("seconds", e.target.value)} placeholder="EX: 8" /></Field></div>
          </>
        ) : (
          <>
            <div className="lg:col-span-6"><Field label="MODELO DE IMAGEM"><select className={inputClass()} value={form.imageModel} onChange={(e) => update("imageModel", e.target.value)}>{imageModels.map((model) => <option key={model}>{model}</option>)}</select></Field></div>
            <div className="lg:col-span-6"><Field label="QUALIDADE"><select className={inputClass()} value={form.imageQuality} onChange={(e) => update("imageQuality", e.target.value)}>{imageQualities.map((q) => <option key={q}>{q}</option>)}</select></Field></div>
          </>
        )}

        <div className="lg:col-span-9"><Field label="O QUE FOI GERADO"><input className={inputClass()} value={form.description} onChange={(e) => update("description", e.target.value.toUpperCase())} placeholder="EX: VÍDEO DE PRODUTOS CAINDO NO ESTÁDIO" /></Field></div>
        <div className="flex items-end lg:col-span-3"><button className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00A94F] px-5 py-3 text-sm font-black uppercase tracking-[0.18em] text-black shadow-[0_0_35px_rgba(0,169,79,0.45)] transition hover:scale-[1.02]"><Save size={17} /> REGISTRAR</button></div>
      </form>
    </NeonPanel>
  );
}

function StatsCards({ records, todayRecords }) {
  const total = sumCredits(records);
  const today = sumCredits(todayRecords);
  const videos = records.filter((r) => r.mediaType === "VÍDEO").length;
  const images = records.filter((r) => r.mediaType === "IMAGEM").length;
  const cards = [
    ["CRÉDITOS HOJE", today, Activity],
    ["CRÉDITOS TOTAIS", total, BarChart3],
    ["VÍDEOS", videos, Video],
    ["IMAGENS", images, Image],
  ];
  return (
    <div className="grid gap-4 md:grid-cols-4">
      {cards.map(([label, value, Icon]) => (
        <NeonPanel key={label} className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-white/45">{label}</p>
              <p className="mt-2 text-3xl font-black uppercase tracking-[0.08em] text-white">{value}</p>
            </div>
            <div className="rounded-2xl border border-[#00A94F]/35 bg-[#00A94F]/15 p-3 text-[#00A94F]"><Icon size={24} /></div>
          </div>
        </NeonPanel>
      ))}
    </div>
  );
}

function RecordCard({ record, onDelete, onStatus, onEdit, readOnly = false }) {
  const detail = record.mediaType === "VÍDEO" ? `${record.videoTool} • ${record.videoQuality} • ${record.seconds || 0}S` : `${record.imageModel} • ${record.imageQuality}`;
  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} className="rounded-3xl border border-white/10 bg-white/[0.035] p-4 transition hover:border-[#00A94F]/40 hover:bg-[#00A94F]/[0.06]">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#00A94F]/35 bg-[#00A94F]/10 px-3 py-1 text-[10px] font-black tracking-[0.18em] text-[#B9FFD7]">{record.mediaType}</span>
            {readOnly ? (
              <span className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-[11px] font-black tracking-[0.18em] text-white/45">{record.status || "STATUS NÃO DEFINIDO"}</span>
            ) : (
              <Badge status={record.status} onChange={(value) => onStatus(record.id, value)} />
            )}
          </div>
          <h3 className="mt-3 truncate text-lg font-black uppercase tracking-[0.12em] text-white">{record.project}</h3>
          <p className="mt-1 text-sm font-bold uppercase tracking-[0.06em] text-white/55">{record.description || "SEM DESCRIÇÃO"}</p>
          <p className="mt-2 text-[11px] font-black uppercase tracking-[0.16em] text-[#00A94F]">{detail}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 md:justify-end">
          <div className="text-left md:text-right">
            <p className="text-[10px] font-black tracking-[0.18em] text-white/40">{formatDate(record.date)} • {record.time}</p>
            <p className="mt-1 text-2xl font-black tracking-[0.08em] text-white">{record.credits} CR</p>
          </div>
          {!readOnly && (
            <>
              <button onClick={() => onEdit(record)} className="rounded-2xl border border-white/10 bg-white/5 p-3 text-white/70 transition hover:border-[#00A94F]/50 hover:text-[#00A94F]"><Edit3 size={18} /></button>
              <button onClick={() => onDelete(record.id)} className="rounded-2xl border border-red-400/20 bg-red-400/10 p-3 text-red-200 transition hover:border-red-400/60"><Trash2 size={18} /></button>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function RecordsList({ records, onDelete, onStatus, onEdit, title = "REGISTROS", readOnly = false }) {
  return (
    <NeonPanel className="p-5 md:p-7">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="text-xl font-black uppercase tracking-[0.16em] text-white">{title}</h2>
        <span className="rounded-full border border-[#00A94F]/30 px-3 py-1 text-[10px] font-black tracking-[0.18em] text-[#B9FFD7]">{records.length} ITENS</span>
      </div>
      <div className="grid gap-3">
        <AnimatePresence>
          {records.length ? records.map((record) => <RecordCard key={record.id} record={record} onDelete={onDelete} onStatus={onStatus} onEdit={onEdit} readOnly={readOnly} />) : <p className="rounded-3xl border border-dashed border-white/15 p-8 text-center text-sm font-black uppercase tracking-[0.16em] text-white/35">NENHUM REGISTRO ENCONTRADO</p>}
        </AnimatePresence>
      </div>
    </NeonPanel>
  );
}

function Filters({ filters, setFilters, records }) {
  const tools = Array.from(new Set(records.map((r) => (r.mediaType === "VÍDEO" ? r.videoTool : r.imageModel)).filter(Boolean)));
  return (
    <NeonPanel className="p-5">
      <div className="grid gap-4 md:grid-cols-4">
        <Field label="DATA INICIAL"><input className={inputClass()} type="date" value={filters.startDate} onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))} /></Field>
        <Field label="DATA FINAL"><input className={inputClass()} type="date" value={filters.endDate} onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))} /></Field>
        <Field label="FERRAMENTA / MODELO"><select className={inputClass()} value={filters.tool} onChange={(e) => setFilters((p) => ({ ...p, tool: e.target.value }))}><option value="">TODAS</option>{tools.map((tool) => <option key={tool}>{tool}</option>)}</select></Field>
        <Field label="BUSCAR"><div className="relative"><Search className="absolute left-3 top-3.5 text-[#00A94F]" size={16} /><input className={`${inputClass()} pl-10`} value={filters.query} onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value.toUpperCase() }))} placeholder="PROJETO OU DESCRIÇÃO" /></div></Field>
      </div>
    </NeonPanel>
  );
}

function ChartPage({ records }) {
  const byProject = Object.entries(groupBy(records, "project")).map(([name, credits]) => ({ name, credits }));
  const byMedia = Object.entries(groupBy(records, "mediaType")).map(([name, credits]) => ({ name, credits }));
  const byDate = Object.entries(groupBy(records, "date")).sort(([a], [b]) => a.localeCompare(b)).map(([name, credits]) => ({ name: formatDate(name), credits }));
  return (
    <div className="grid gap-5">
      <NeonPanel className="p-6"><h2 className="mb-5 text-2xl font-black uppercase tracking-[0.16em] text-white">GRÁFICOS POR PROJETO, MÍDIA E PERÍODO</h2><div className="h-80"><ResponsiveContainer><BarChart data={byProject}><CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.08)" /><XAxis dataKey="name" stroke="rgba(255,255,255,.55)" fontSize={10} /><YAxis stroke="rgba(255,255,255,.55)" fontSize={10} /><Tooltip contentStyle={{ background: "#050805", border: "1px solid #00A94F", color: "#fff" }} /><Bar dataKey="credits" fill="#00A94F" radius={[12, 12, 0, 0]} /></BarChart></ResponsiveContainer></div></NeonPanel>
      <div className="grid gap-5 lg:grid-cols-2">
        <NeonPanel className="p-6"><h3 className="mb-5 text-lg font-black uppercase tracking-[0.16em] text-white">CONSUMO POR MÍDIA</h3><div className="h-72"><ResponsiveContainer><PieChart><Pie data={byMedia} dataKey="credits" nameKey="name" outerRadius={105} label>{byMedia.map((_, i) => <Cell key={i} fill={i % 2 ? "#B9FFD7" : "#00A94F"} />)}</Pie><Tooltip contentStyle={{ background: "#050805", border: "1px solid #00A94F", color: "#fff" }} /></PieChart></ResponsiveContainer></div></NeonPanel>
        <NeonPanel className="p-6"><h3 className="mb-5 text-lg font-black uppercase tracking-[0.16em] text-white">CONSUMO POR PERÍODO</h3><div className="h-72"><ResponsiveContainer><AreaChart data={byDate}><CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.08)" /><XAxis dataKey="name" stroke="rgba(255,255,255,.55)" fontSize={10} /><YAxis stroke="rgba(255,255,255,.55)" fontSize={10} /><Tooltip contentStyle={{ background: "#050805", border: "1px solid #00A94F", color: "#fff" }} /><Area type="monotone" dataKey="credits" stroke="#00A94F" fill="#00A94F" fillOpacity={0.25} /></AreaChart></ResponsiveContainer></div></NeonPanel>
      </div>
    </div>
  );
}

function FolderModal({ records, folder, onClose, onSave }) {
  const [name, setName] = useState(folder?.name || "");
  const [selected, setSelected] = useState(folder?.recordIds || []);
  const toggle = (id) => setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-md">
      <NeonPanel className="max-h-[90vh] w-full max-w-4xl overflow-auto p-6">
        <div className="mb-5 flex items-center justify-between"><h2 className="text-2xl font-black uppercase tracking-[0.14em] text-white">{folder ? "EDITAR PASTA" : "ADICIONAR PASTA DE PROJETOS"}</h2><button onClick={onClose} className="rounded-2xl border border-white/10 p-3 text-white/60 hover:text-white"><X size={18} /></button></div>
        <Field label="NOME DA PASTA"><input className={inputClass()} value={name} onChange={(e) => setName(e.target.value.toUpperCase())} placeholder="EX: INAUGURAÇÃO SÃO LUÍS" /></Field>
        <div className="mt-5 grid gap-3">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-white/50">SELECIONE OS REGISTROS</p>
          {records.map((record) => (
            <button key={record.id} onClick={() => toggle(record.id)} className={`flex items-center justify-between gap-4 rounded-3xl border p-4 text-left transition ${selected.includes(record.id) ? "border-[#00A94F] bg-[#00A94F]/15" : "border-white/10 bg-white/[0.035]"}`}>
              <div><p className="font-black uppercase tracking-[0.1em] text-white">{record.project}</p><p className="text-xs font-bold uppercase tracking-[0.1em] text-white/45">{formatDate(record.date)} • {record.mediaType} • {record.description || "SEM DESCRIÇÃO"}</p></div>
              <div className="flex items-center gap-3 text-[#00A94F]"><span className="text-xl font-black text-white">{record.credits} CR</span>{selected.includes(record.id) && <Check />}</div>
            </button>
          ))}
        </div>
        <button onClick={() => name.trim() && onSave({ id: folder?.id || uid(), name, recordIds: selected })} className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00A94F] px-5 py-4 text-sm font-black uppercase tracking-[0.18em] text-black"><Save size={18} /> SALVAR PASTA</button>
      </NeonPanel>
    </div>
  );
}

function ProjectsPage({ folders, setFolders, records, onDelete, onStatus, onEdit }) {
  const [modal, setModal] = useState(null);
  const [openFolder, setOpenFolder] = useState(null);
  const current = folders.find((f) => f.id === openFolder);
  const folderRecords = current ? records.filter((r) => current.recordIds.includes(r.id)) : [];
  const saveFolder = (folder) => {
    const stampedFolder = { ...folder, updatedAt: new Date().toISOString() };
    setFolders((prev) => {
      const exists = prev.some((item) => item.id === stampedFolder.id);
      return exists ? prev.map((item) => (item.id === stampedFolder.id ? stampedFolder : item)) : [...prev, stampedFolder];
    });
    setModal(null);
  };
  if (current) {
    return (
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><button onClick={() => setOpenFolder(null)} className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-xs font-black uppercase tracking-[0.18em] text-white/70">VOLTAR PARA PASTAS</button><button onClick={() => setModal(current)} className="flex items-center gap-2 rounded-2xl border border-[#00A94F]/40 bg-[#00A94F]/10 px-5 py-3 text-xs font-black uppercase tracking-[0.18em] text-[#B9FFD7]"><Edit3 size={16} /> EDITAR PASTA</button></div>
        <StatsCards records={folderRecords} todayRecords={folderRecords.filter((r) => r.date === nowInfo().date)} />
        <RecordsList title={`PASTA: ${current.name}`} records={folderRecords} onDelete={onDelete} onStatus={onStatus} onEdit={onEdit} />
        {modal && <FolderModal records={records} folder={modal} onClose={() => setModal(null)} onSave={saveFolder} />}
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      <button onClick={() => setModal({ name: "", recordIds: [] })} className="flex w-fit items-center gap-2 rounded-2xl bg-[#00A94F] px-5 py-3 text-sm font-black uppercase tracking-[0.18em] text-black shadow-[0_0_35px_rgba(0,169,79,0.35)]"><FolderPlus size={18} /> ADICIONAR PASTA DE PROJETOS</button>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {folders.map((folder) => {
          const items = records.filter((r) => folder.recordIds.includes(r.id));
          return (
            <NeonPanel key={folder.id} className="p-6">
              <button onClick={() => setOpenFolder(folder.id)} className="w-full text-left">
                <div className="mb-5 flex items-center justify-between"><Folder className="text-[#00A94F]" size={38} /><span className="rounded-full border border-[#00A94F]/25 px-3 py-1 text-[10px] font-black text-[#B9FFD7]">{items.length} REGISTROS</span></div>
                <h3 className="text-2xl font-black uppercase tracking-[0.12em] text-white">{folder.name}</h3>
                <p className="mt-3 text-3xl font-black text-[#00A94F]">{sumCredits(items)} CR</p>
              </button>
              <button onClick={() => setModal(folder)} className="mt-5 flex items-center gap-2 rounded-2xl border border-white/10 px-4 py-2 text-xs font-black uppercase tracking-[0.16em] text-white/60 hover:text-white"><Edit3 size={14} /> EDITAR</button>
            </NeonPanel>
          );
        })}
      </div>
      {!folders.length && <p className="rounded-3xl border border-dashed border-white/15 p-8 text-center text-sm font-black uppercase tracking-[0.16em] text-white/35">NENHUMA PASTA CRIADA</p>}
      {modal && <FolderModal records={records} folder={modal.id ? modal : null} onClose={() => setModal(null)} onSave={saveFolder} />}
    </div>
  );
}

function EditModal({ record, onClose, onSave }) {
  const [form, setForm] = useState(record);
  const update = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-md">
      <NeonPanel className="w-full max-w-4xl p-6">
        <div className="mb-5 flex items-center justify-between"><h2 className="text-2xl font-black uppercase tracking-[0.14em] text-white">EDITAR REGISTRO</h2><button onClick={onClose} className="rounded-2xl border border-white/10 p-3 text-white/60"><X size={18} /></button></div>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="DATA"><input className={inputClass()} type="date" value={form.date} onChange={(e) => update("date", e.target.value)} /></Field>
          <Field label="HORA"><input className={inputClass()} value={form.time} onChange={(e) => update("time", e.target.value)} /></Field>
          <Field label="CRÉDITOS"><input className={inputClass()} type="number" value={form.credits} onChange={(e) => update("credits", Number(e.target.value))} /></Field>
          <Field label="PROJETO"><input className={inputClass()} value={form.project} onChange={(e) => update("project", e.target.value.toUpperCase())} /></Field>
          <Field label="MÍDIA"><select className={inputClass()} value={form.mediaType} onChange={(e) => update("mediaType", e.target.value)}>{mediaOptions.map((m) => <option key={m}>{m}</option>)}</select></Field>
          <Field label="STATUS"><select className={inputClass()} value={form.status || ""} onChange={(e) => update("status", e.target.value)}><option value="">DEFINIR STATUS</option>{statusOptions.map((s) => <option key={s}>{s}</option>)}</select></Field>
          {form.mediaType === "VÍDEO" ? <><Field label="FERRAMENTA"><select className={inputClass()} value={form.videoTool} onChange={(e) => update("videoTool", e.target.value)}>{videoTools.map((tool) => <option key={tool}>{tool}</option>)}</select></Field><Field label="QUALIDADE"><select className={inputClass()} value={form.videoQuality} onChange={(e) => update("videoQuality", e.target.value)}>{videoQualities.map((q) => <option key={q}>{q}</option>)}</select></Field><Field label="SEGUNDOS"><input className={inputClass()} type="number" value={form.seconds} onChange={(e) => update("seconds", e.target.value)} /></Field></> : <><Field label="MODELO"><select className={inputClass()} value={form.imageModel} onChange={(e) => update("imageModel", e.target.value)}>{imageModels.map((model) => <option key={model}>{model}</option>)}</select></Field><Field label="QUALIDADE"><select className={inputClass()} value={form.imageQuality} onChange={(e) => update("imageQuality", e.target.value)}>{imageQualities.map((q) => <option key={q}>{q}</option>)}</select></Field></>}
          <div className="md:col-span-3"><Field label="DESCRIÇÃO"><input className={inputClass()} value={form.description} onChange={(e) => update("description", e.target.value.toUpperCase())} /></Field></div>
        </div>
        <button onClick={() => onSave(form)} className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00A94F] px-5 py-4 text-sm font-black uppercase tracking-[0.18em] text-black"><Save size={18} /> SALVAR ALTERAÇÕES</button>
      </NeonPanel>
    </div>
  );
}

function ReportsPage({ records }) {
  const [type, setType] = useState("SEMANAL");
  const rangeRecords = useMemo(() => {
    const now = new Date();
    const start = type === "SEMANAL" ? startOfWeek(now) : startOfMonth(now);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return records.filter((r) => inRangeByDateString(r.date, start, end));
  }, [records, type]);

  const downloadReport = () => {
    const title = `RELATÓRIO ${type} - BALANÇO DE GASTOS HIGGSFIELD VESTCASA`;
    const rows = rangeRecords.map((r) => `<tr><td>${formatDate(r.date)}</td><td>${r.time}</td><td>${r.project}</td><td>${r.mediaType}</td><td>${r.mediaType === "VÍDEO" ? r.videoTool : r.imageModel}</td><td>${r.status || "NÃO DEFINIDO"}</td><td>${r.credits} CR</td></tr>`).join("");
    const html = `<!doctype html><html><head><meta charset='utf-8'><title>${title}</title><style>@media print{button{display:none}}body{font-family:Arial,sans-serif;background:#050805;color:#fff;padding:32px;text-transform:uppercase}h1{color:#00A94F;letter-spacing:3px}table{width:100%;border-collapse:collapse;margin-top:24px}td,th{border:1px solid #00A94F55;padding:10px;font-size:12px}th{background:#00A94F;color:#000}.total{font-size:24px;color:#00A94F;font-weight:900}button{background:#00A94F;border:0;padding:14px 22px;border-radius:14px;font-weight:900;cursor:pointer}</style></head><body><button onclick='window.print()'>BAIXAR / SALVAR EM PDF</button><h1>${title}</h1><p class='total'>TOTAL DE CRÉDITOS: ${sumCredits(rangeRecords)} CR</p><table><thead><tr><th>DATA</th><th>HORA</th><th>PROJETO</th><th>MÍDIA</th><th>FERRAMENTA/MODELO</th><th>STATUS</th><th>CRÉDITOS</th></tr></thead><tbody>${rows || "<tr><td colspan='7'>SEM REGISTROS NO PERÍODO</td></tr>"}</tbody></table><script>setTimeout(()=>window.print(),400)</script></body></html>`;
    const win = window.open("", "_blank");
    if (!win) return alert("O POP-UP FOI BLOQUEADO. PERMITA POP-UPS PARA GERAR O PDF.");
    win.document.write(html);
    win.document.close();
  };

  return (
    <div className="grid gap-5">
      <NeonPanel className="p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div><h2 className="text-2xl font-black uppercase tracking-[0.16em] text-white">RELATÓRIO EM PDF</h2><p className="mt-2 text-xs font-bold uppercase tracking-[0.16em] text-white/45">SEMANAL OU MENSAL, COM CRÉDITOS E PROJETOS</p></div>
          <div className="flex flex-wrap gap-3"><button onClick={() => setType("SEMANAL")} className={`rounded-2xl px-5 py-3 text-xs font-black tracking-[0.18em] ${type === "SEMANAL" ? "bg-[#00A94F] text-black" : "border border-white/10 text-white/60"}`}>SEMANAL</button><button onClick={() => setType("MENSAL")} className={`rounded-2xl px-5 py-3 text-xs font-black tracking-[0.18em] ${type === "MENSAL" ? "bg-[#00A94F] text-black" : "border border-white/10 text-white/60"}`}>MENSAL</button></div>
        </div>
      </NeonPanel>
      <StatsCards records={rangeRecords} todayRecords={rangeRecords.filter((r) => r.date === nowInfo().date)} />
      <button onClick={downloadReport} className="flex w-fit items-center gap-2 rounded-2xl bg-[#00A94F] px-6 py-4 text-sm font-black uppercase tracking-[0.18em] text-black shadow-[0_0_35px_rgba(0,169,79,0.35)]"><Download size={18} /> DOWNLOAD DO PDF</button>
      <RecordsList title={`PRÉVIA DO RELATÓRIO ${type}`} records={rangeRecords} onDelete={() => {}} onStatus={() => {}} onEdit={() => {}} readOnly />
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState("dashboard");
  const [records, setRecords] = useState(() => loadJSON(STORAGE_KEYS.records, []));
  const [folders, setFolders] = useState(() => loadJSON(STORAGE_KEYS.folders, []));
  const [sheetsEndpoint, setSheetsEndpoint] = useState(() => loadText(STORAGE_KEYS.sheetsEndpoint));
  const [syncStatus, setSyncStatus] = useState("local");
  const [initialSyncDone, setInitialSyncDone] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState("");
  const [filters, setFilters] = useState({ startDate: "", endDate: "", tool: "", query: "" });
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(records));
    }
  }, [records]);
  useEffect(() => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEYS.folders, JSON.stringify(folders));
    }
  }, [folders]);
  useEffect(() => {
    if (typeof window !== "undefined" && window.localStorage) {
      const endpoint = sheetsEndpoint.trim();
      if (endpoint) window.localStorage.setItem(STORAGE_KEYS.sheetsEndpoint, endpoint);
      else window.localStorage.removeItem(STORAGE_KEYS.sheetsEndpoint);
    }
  }, [sheetsEndpoint]);
  useEffect(() => {
    let ignore = false;
    const endpoint = sheetsEndpoint.trim();
    if (!endpoint) {
      setSyncStatus("local");
      setInitialSyncDone(true);
      return () => {
        ignore = true;
      };
    }

    setInitialSyncDone(false);
    setSyncStatus("loading");
    sheetsRequest(endpoint, "load")
      .then((data) => {
        if (ignore) return;
        setRecords((prev) => sortByLatest(mergeById(data.records || [], prev)));
        setFolders((prev) => mergeById(data.folders || [], prev));
        setLastSyncAt(new Date().toISOString());
        setSyncStatus("online");
      })
      .catch((error) => {
        console.error(error);
        if (!ignore) setSyncStatus("error");
      })
      .finally(() => {
        if (!ignore) setInitialSyncDone(true);
      });

    return () => {
      ignore = true;
    };
  }, [sheetsEndpoint]);
  useEffect(() => {
    const endpoint = sheetsEndpoint.trim();
    if (!endpoint || !initialSyncDone) return;
    let ignore = false;
    const timer = setTimeout(() => {
      setSyncStatus("saving");
      sheetsRequest(endpoint, "save", { records, folders })
        .then(() => {
          if (ignore) return;
          setLastSyncAt(new Date().toISOString());
          setSyncStatus("online");
        })
        .catch((error) => {
          console.error(error);
          if (!ignore) setSyncStatus("error");
        });
    }, 700);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [records, folders, sheetsEndpoint, initialSyncDone]);

  const today = nowInfo().date;
  const filteredRecords = useMemo(() => records.filter((r) => {
    const tool = r.mediaType === "VÍDEO" ? r.videoTool : r.imageModel;
    if (filters.startDate && r.date < filters.startDate) return false;
    if (filters.endDate && r.date > filters.endDate) return false;
    if (filters.tool && tool !== filters.tool) return false;
    if (filters.query && !`${r.project} ${r.description}`.includes(filters.query)) return false;
    return true;
  }).sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)), [records, filters]);

  const todayRecords = filteredRecords.filter((r) => r.date === today);
  const addRecord = (record) => setRecords((prev) => [{ ...record, updatedAt: new Date().toISOString() }, ...prev]);
  const deleteRecord = (id) => {
    const updatedAt = new Date().toISOString();
    setRecords((prev) => prev.filter((r) => r.id !== id));
    setFolders((prev) => prev.map((f) => ({ ...f, updatedAt, recordIds: f.recordIds.filter((recordId) => recordId !== id) })));
  };
  const updateStatus = (id, status) => setRecords((prev) => prev.map((r) => (r.id === id ? { ...r, status, updatedAt: new Date().toISOString() } : r)));
  const saveEdit = (record) => {
    const stampedRecord = { ...record, credits: Number(record.credits || 0), updatedAt: new Date().toISOString() };
    setRecords((prev) => prev.map((r) => (r.id === stampedRecord.id ? stampedRecord : r)));
    setEditing(null);
  };
  const syncNow = async () => {
    const endpoint = sheetsEndpoint.trim();
    if (!endpoint) return;
    setSyncStatus("loading");
    try {
      const data = await sheetsRequest(endpoint, "load");
      const mergedRecords = sortByLatest(mergeById(data.records || [], records));
      const mergedFolders = mergeById(data.folders || [], folders);
      setRecords(mergedRecords);
      setFolders(mergedFolders);
      await sheetsRequest(endpoint, "save", { records: mergedRecords, folders: mergedFolders });
      setLastSyncAt(new Date().toISOString());
      setSyncStatus("online");
    } catch (error) {
      console.error(error);
      setSyncStatus("error");
    }
  };

  return (
    <main className="min-h-screen overflow-x-hidden pb-10 font-[Orbitron,Inter,system-ui,sans-serif] text-white">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@500;700;900&family=Inter:wght@500;700;900&display=swap');`}</style>
      <MatrixBackground />
      <Header setPage={setPage} />
      <section className="mx-auto mt-7 grid w-full max-w-7xl gap-5 px-4">
        <SheetsConnectionPanel endpoint={sheetsEndpoint} onSaveEndpoint={setSheetsEndpoint} onClearEndpoint={() => setSheetsEndpoint("")} syncStatus={syncStatus} lastSyncAt={lastSyncAt} onSync={syncNow} />
        {page === "dashboard" && <><RegisterForm onAdd={addRecord} /><StatsCards records={filteredRecords} todayRecords={todayRecords} /><Filters filters={filters} setFilters={setFilters} records={records} /><RecordsList title="REGISTROS DO DIA E HISTÓRICO FILTRADO" records={filteredRecords} onDelete={deleteRecord} onStatus={updateStatus} onEdit={setEditing} /></>}
        {page === "charts" && <><Filters filters={filters} setFilters={setFilters} records={records} /><ChartPage records={filteredRecords} /></>}
        {page === "projects" && <ProjectsPage folders={folders} setFolders={setFolders} records={records} onDelete={deleteRecord} onStatus={updateStatus} onEdit={setEditing} />}
        {page === "history" && <><Filters filters={filters} setFilters={setFilters} records={records} /><RecordsList title="HISTÓRICO POR DIA" records={filteredRecords} onDelete={deleteRecord} onStatus={updateStatus} onEdit={setEditing} /></>}
        {page === "reports" && <ReportsPage records={filteredRecords} />}
      </section>
      <footer className="mx-auto mt-10 max-w-7xl px-4 text-center text-[10px] font-black uppercase tracking-[0.28em] text-white/35">
        SISTEMA IDEALIZADO POR MARLLON MOTTA • CONTROLE ESTRATÉGICO DE CRÉDITOS HIGGSFIELD VESTCASA
      </footer>
      {editing && <EditModal record={editing} onClose={() => setEditing(null)} onSave={saveEdit} />}
    </main>
  );
}
