"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Upload, FileText, X, RotateCw, Inbox } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { compactMoney, Data, fileSize, money, Tone } from "../lib";

export function Chart({
  data,
  keyName = "amount_paise",
  xKey = "date",
  height = 240,
  tooltipMoney = true,
}: {
  data: Data[];
  keyName?: string;
  xKey?: string;
  height?: number;
  tooltipMoney?: boolean;
}) {
  const gradientId = useId().replace(/:/g, "");
  return (
    <div className="chart" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00baf2" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#00baf2" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="#e8eef5" />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 10, fill: "#74859a" }}
            tickLine={false}
            axisLine={false}
            minTickGap={30}
          />
          <YAxis
            tickFormatter={(n) => (tooltipMoney ? compactMoney(Number(n)) : String(n))}
            tick={{ fontSize: 10, fill: "#74859a" }}
            tickLine={false}
            axisLine={false}
            width={58}
          />
          <Tooltip
            formatter={(v) => (tooltipMoney ? money(Number(v)) : String(v))}
            contentStyle={{
              borderRadius: 10,
              border: "1px solid #e1e9f2",
              boxShadow: "0 8px 24px rgba(16,36,58,.1)",
              fontSize: 12,
            }}
          />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey={keyName}
            stroke="#00a5d6"
            strokeWidth={2.4}
            fill={`url(#${gradientId})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Stat({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string;
  note?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="card statcard">
      <div className="stathead">
        <span>{label}</span>
        {icon && <span className="staticon">{icon}</span>}
      </div>
      <div className="value">{value}</div>
      {note && <div className="statfoot">{note}</div>}
    </div>
  );
}

export function StatusChip({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
  return <span className={`chip chip-${tone}`}>{label}</span>;
}

export function Skeleton({ lines = 2 }: { lines?: number }) {
  return (
    <div className="skeleton" aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <span key={i} style={{ width: `${88 - i * 18}%` }} />
      ))}
    </div>
  );
}

export function StatSkeleton() {
  return (
    <div className="card statcard" aria-hidden="true">
      <Skeleton lines={1} />
      <div className="skel-value" />
      <Skeleton lines={1} />
    </div>
  );
}

export function BlockSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="card space" aria-busy="true" aria-label="Loading">
      <Skeleton lines={1} />
      <div style={{ height: 12 }} />
      {Array.from({ length: rows }).map((_, i) => (
        <div className="skel-row" key={i} />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  icon,
  action,
}: {
  title: string;
  children?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="emptyempty">
      <div className="emptyicon">{icon || <Inbox size={22} />}</div>
      <h3>{title}</h3>
      {children && <p className="small muted">{children}</p>}
      {action && <div className="space-sm">{action}</div>}
    </div>
  );
}

export function UploadZone({
  inputId,
  inputLabel,
  title = "Upload your distributor invoice",
  helper = "PDF, PNG or JPEG · up to 5 MB",
  file,
  busy,
  error,
  onFile,
  onAnalyze,
  analyzeLabel = "Analyse invoice",
}: {
  inputId: string;
  inputLabel: string;
  title?: string;
  helper?: string;
  file: File | null;
  busy?: boolean;
  error?: string;
  onFile: (file: File | null) => void;
  onAnalyze: () => void;
  analyzeLabel?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const isImage = file && (file.type.startsWith("image/") || /\.(png|jpe?g)$/i.test(file.name));

  useEffect(() => {
    if (!file || !isImage) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file, isImage]);

  const clear = () => {
    if (inputRef.current) inputRef.current.value = "";
    onFile(null);
  };

  return (
    <div className="uploadwrap">
      <input
        ref={inputRef}
        id={inputId}
        className="sr-only"
        aria-label={inputLabel}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
        disabled={busy}
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          if (chosen) onFile(chosen);
          e.target.value = "";
        }}
      />
      <div
        className={`dropzone ${drag ? "dragging" : ""} ${error ? "haserror" : ""} ${file ? "hasfile" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDrag(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDrag(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (busy) return;
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) onFile(dropped);
        }}
      >
        {!file ? (
          <button
            type="button"
            className="drophit"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <span className="dropicon">
              <Upload size={24} />
            </span>
            <strong>{busy ? "Reading your invoice…" : title}</strong>
            <span className="small muted">
              Drag and drop here, or <span className="linktext">browse files</span>
            </span>
            <span className="small muted">{helper}</span>
          </button>
        ) : (
          <div className="filepreview">
            <div className="filethumb">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Selected invoice preview" />
              ) : (
                <FileText size={26} />
              )}
            </div>
            <div className="filemeta">
              <strong title={file.name}>{file.name}</strong>
              <span className="small muted">{fileSize(file.size)} · Ready to analyse</span>
              <div className="filerow">
                <button
                  type="button"
                  className="button smallbtn"
                  disabled={busy}
                  onClick={onAnalyze}
                >
                  {busy ? (
                    <>
                      <RotateCw size={14} className="spin" /> Analysing…
                    </>
                  ) : (
                    analyzeLabel
                  )}
                </button>
                <button
                  type="button"
                  className="button secondary smallbtn"
                  disabled={busy}
                  onClick={() => inputRef.current?.click()}
                >
                  Replace file
                </button>
                <button
                  type="button"
                  className="linkbtn"
                  disabled={busy}
                  onClick={clear}
                >
                  <X size={13} /> Remove
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      {error && (
        <p className="fielderror" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function ScoreBars({ breakdown }: { breakdown?: Data }) {
  const labels: Record<string, { label: string; max: number }> = {
    cash_flow: { label: "Cash flow consistency", max: 30 },
    history: { label: "Settlement history", max: 25 },
    affordability: { label: "Repayment affordability", max: 20 },
    invoice_integrity: { label: "Invoice quality", max: 15 },
    obligations: { label: "Existing obligations", max: 10 },
  };
  const entries = Object.entries(breakdown || {});
  if (!entries.length) return null;
  return (
    <div className="bars">
      {entries.map(([k, v]) => {
        const meta = labels[k] || { label: k.replaceAll("_", " "), max: 30 };
        const pct = Math.max(0, Math.min(100, (Number(v) / meta.max) * 100));
        return (
          <div className="barlock" key={k}>
            <div className="barhead small">
              <span>{meta.label}</span>
              <b>
                {Number(v).toFixed(1)} / {meta.max}
              </b>
            </div>
            <div className="bar">
              <span style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
