"use client";
import { useEffect, useState, useCallback } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  LayoutDashboard,
  FileSearch,
  Wallet,
  CircleCheck,
  ShieldCheck,
  Upload,
  RefreshCw,
  IndianRupee,
  TrendingUp,
  Store,
  Clock,
  Receipt,
  Volume2,
  Package,
  Landmark,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { motion } from "framer-motion";
import InvoiceEditor from "./invoice-editor";
type Data = Record<string, any>;
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const money = (p: number = 0) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(p / 100);
async function api(path: string, body?: unknown, key?: string) {
  const response = await fetch(API + "/api" + path, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body instanceof FormData
        ? {}
        : {
            "Content-Type": "application/json",
            ...(key ? { "Idempotency-Key": key } : {}),
          },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      `${data.code}: ${data.message}${data.details?.reasons?.length ? " · " + data.details.reasons.join(", ") : ""}`,
    );
  return data;
}
const uid = () => crypto.randomUUID();
function Chart({
  data,
  keyName = "amount_paise",
}: {
  data: Data[];
  keyName?: string;
}) {
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00baf2" stopOpacity={0.17} />
              <stop offset="100%" stopColor="#00baf2" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 5"
            vertical={false}
            stroke="#eaf0f6"
          />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: "#8190a3" }}
            tickLine={false}
            axisLine={false}
            minTickGap={35}
          />
          <YAxis
            tickFormatter={(n) => `₹${Math.round(n / 100000)}k`}
            tick={{ fontSize: 10, fill: "#8190a3" }}
            tickLine={false}
            axisLine={false}
            width={52}
          />
          <Tooltip formatter={(v: number) => money(v)} />
          <Area
            isAnimationActive={false}
              type="monotone"
            dataKey={keyName}
            stroke="#00a9dd"
            strokeWidth={2.5}
            fill="url(#chartFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
function Stat({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="card">
      <div className="stathead">
        {label}
        {icon}
      </div>
      <div className="value">{value}</div>
      <div className="statfoot">{note}</div>
    </div>
  );
}
export default function Home() {
  const [role, setRole] = useState("Merchant"),
    [screen, setScreen] = useState("Overview"),
    [merchantId, setMerchantId] = useState(1),
    [merchant, setMerchant] = useState<Data | null>(null),
    [settlements, setSettlements] = useState<Data[]>([]),
    [invoice, setInvoice] = useState<Data | null>(null),
    [assessment, setAssessment] = useState<Data | null>(null),
    [offer, setOffer] = useState<Data | null>(null),
    [loan, setLoan] = useState<Data | null>(null),
    [dashboard, setDashboard] = useState<Data | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [aiDown, setAiDown] = useState(false),
    [scenario, setScenario] = useState("A"),
    [tenure, setTenure] = useState(30),
    [amount, setAmount] = useState(2840000),
    [quotation, setQuotation] = useState<Data | null>(null),
    [consent, setConsent] = useState(false),
    [manual, setManual] = useState(false),
    [manualText, setManualText] = useState(""),
    [settlementAmount, setSettlementAmount] = useState("41333.33"),
    [authorizedAmount, setAuthorizedAmount] = useState("50000"),
    [language, setLanguage] = useState("en-IN"),
    [explanation, setExplanation] = useState<Data | null>(null),
    [insight, setInsight] = useState<Data | null>(null),
    [voiceNote, setVoiceNote] = useState(""),
    [fraudText, setFraudText] = useState<Data | null>(null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };
  const loadMerchant = useCallback(async (id: number) => {
    const [m, s] = await Promise.all([
      api(`/merchants/${id}`),
      api(`/merchants/${id}/settlements`),
    ]);
    setMerchant(m);
    setSettlements(s);
    const active = m.loans.find(
      (l: Data) => l.status === "active" || l.status === "defaulted_frozen",
    );
    if (active) setLoan(await api(`/loans/${active.id}/repayments`));
    else setLoan(null);
  }, []);
  useEffect(() => {
    run(() => loadMerchant(merchantId));
  }, [merchantId, loadMerchant]);
  useEffect(() => {
    if (role === "Distributor")
      run(async () => setDashboard(await api("/distributor/1/dashboard")));
    if (role === "Lending partner")
      run(async () => setDashboard(await api("/lender/portfolio")));
  }, [role]);
  useEffect(() => {
    if (screen !== "Credit offer") return;
    let active = true;
    const timer = setTimeout(() => {
      api("/credit/quote", {
        principal_paise: amount,
        tenure_days: tenure,
        merchant_id: invoice?.merchant_id || merchantId,
      })
        .then((q) => {
          if (active) setQuotation(q);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [amount, tenure, screen, invoice, merchantId]);
  const evaluate = async (i: Data) => {
    setInvoice(i);
    setFraudText(null);
    setAssessment(
      await api("/credit/evaluate", { invoice_id: i.id, tenure_days: tenure }),
    );
    setOffer(null);
    setConsent(false);
  };
  const loadSample = () =>
    run(async () => {
      const r = await api("/demo/load-sample-extraction", { scenario });
      setMerchantId(r.invoice.merchant_id);
      await evaluate(r.invoice);
      setScreen("Invoice intelligence");
      setMessage("sample_preextracted · NOT live AI");
    });
  const upload = async (file: File) =>
    run(async () => {
      setInvoice(null);
      setAssessment(null);
      setOffer(null);
      const form = new FormData();
      form.append("file", file);
      form.append("merchant_id", String(merchantId));
      const r = await api("/invoices/analyze", form);
      setAiDown(!r.ai_available);
      if (r.invoice) {
        await evaluate(r.invoice);
        setScreen("Invoice intelligence");
        if (role === "Distributor")
          setDashboard(await api("/distributor/1/dashboard"));
      } else
        setMessage(
          `${r.message}. ${r.reason}. Enter fields manually or load a pre-extracted sample.`,
        );
    });
  const newOffer = () =>
    run(async () => {
      if (!invoice) return;
      const r = await api("/credit/offer", {
        invoice_id: invoice.id,
        tenure_days: tenure,
      });
      setOffer(r);
      setAmount(r.principal_paise);
      setQuotation(r);
      setConsent(false);
      setScreen("Credit offer");
    });
  const accept = () =>
    run(async () => {
      if (!offer) return;
      const r = await api(
        "/credit/accept",
        {
          offer_id: offer.id,
          consent: {
            accepted: consent,
            language,
            text_version: "v1",
            purposes: ["invoice_financing", "settlement_repayment"],
            data_categories: ["invoice", "settlements"],
          },
        },
        `accept-${offer.id}`,
      );
      setLoan(await api(`/loans/${r.loan_id}/repayments`));
      setScreen("Active restock");
      await loadMerchant(merchantId);
    });
  const pay = () =>
    run(async () => {
      await api(
        "/disbursements/simulate",
        { loan_id: loan?.loan_id },
        `disburse-${loan?.loan_id}`,
      );
      setLoan(await api(`/loans/${loan?.loan_id}/repayments`));
      setMessage("Distributor payment received (simulated).");
    });
  const toPaise = (v: string) => {
    if (!/^\d+(\.\d{1,2})?$/.test(v))
      throw new Error(
        "Enter a positive amount with at most two decimal places",
      );
    const [r, p = ""] = v.split(".");
    return Number(r) * 100 + Number(p.padEnd(2, "0"));
  };
  const advance = (days: number, miss = false) =>
    run(async () => {
      await api(
        "/settlements/simulate",
        {
          loan_id: loan?.loan_id,
          days,
          start_day: loan?.next_day,
          settlement_paise: miss ? 0 : toPaise(settlementAmount),
          authorized_paise: toPaise(authorizedAmount),
        },
        `repay-${loan?.loan_id}-${loan?.next_day}-${days}-${miss}-${settlementAmount}-${authorizedAmount}`,
      );
      setLoan(await api(`/loans/${loan?.loan_id}/repayments`));
    });
  const reset = () =>
    run(async () => {
      await api("/demo/reset", {});
      setInvoice(null);
      setAssessment(null);
      setOffer(null);
      setLoan(null);
      setInsight(null);
      setExplanation(null);
      setMerchantId(1);
      setRole("Merchant");
      setScreen("Overview");
      await loadMerchant(1);
      setMessage("Synthetic demo reset. Audit history retained.");
    });
  const speak = () =>
    run(async () => {
      if (!offer) return;
      const result = await api("/voice/explain", {
        offer_id: offer.id,
        language,
      });
      setExplanation(result);
      if (!("speechSynthesis" in window)) {
        setVoiceNote(
          "Speech is unavailable in this browser. Read the captions below.",
        );
        return;
      }
      const voices = speechSynthesis.getVoices();
      let voice =
        voices.find((v) => v.lang === language) ||
        voices.find((v) => v.lang.startsWith(language.slice(0, 2)));
      let note = "";
      if (!voice && language === "mr-IN") {
        voice = voices.find((v) => v.lang.startsWith("hi"));
        if (voice) note = "Marathi voice unavailable; using a Hindi voice.";
      }
      if (!voice) {
        setVoiceNote(
          "No voice available for this language. Captions are shown below.",
        );
        return;
      }
      setVoiceNote(note);
      speechSynthesis.cancel();
      const speech = new SpeechSynthesisUtterance(result.text);
      speech.voice = voice;
      speech.lang = voice.lang;
      speechSynthesis.speak(speech);
    });
  const monthly = settlements
    .slice(-30)
    .reduce((s, x) => s + x.amount_paise, 0);
  const tabs = [
    ["Overview", LayoutDashboard],
    ["Invoice intelligence", FileSearch],
    ["Credit offer", Wallet],
    ["Active restock", Receipt],
  ] as const;
  const pageTitle =
    role === "Merchant"
      ? screen === "Overview"
        ? "A good day to grow your business."
        : screen
      : role === "Distributor"
        ? "Your distributor workspace"
        : "Lending partner portfolio";
  const manualTemplate = {
    invoice_number: "MANUAL-001",
    invoice_date: "2026-12-20",
    due_date: "2027-01-19",
    distributor_name: "Metro Pharma Distributors",
    distributor_gstin: "27ABCDE1234F1Z5",
    merchant_name: merchant?.name || "",
    merchant_gstin: merchant?.gstin || "",
    line_items: [
      {
        name: "Medicine",
        qty: 1,
        unit_price_paise: 10000,
        amount_paise: 10000,
        tax_pct: 12,
        tax_paise: 1200,
      },
    ],
    subtotal_paise: 10000,
    tax_paise: 1200,
    grand_total_paise: 11200,
    confidence: { manual: 1 },
    uncertainty_notes: [],
  };
  return (
    <>
      <div className="prototype">
        Unofficial hackathon prototype · Simulated · Synthetic data
      </div>
      <header className="topbar">
        <div className="brand">
          <div className="logo">
            pay<span>tm</span>
          </div>
          <b>Restock</b>
        </div>
        <div className="topactions">
          <span className="tag blue">BUILD FOR INDIA</span>
          <label className="small muted">
            Demo role{" "}
            <select
              aria-label="Demo role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setDashboard(null);
              }}
            >
              <option>Merchant</option>
              <option>Distributor</option>
              <option>Lending partner</option>
            </select>
          </label>
          <div className="avatar">SM</div>
        </div>
      </header>
      <div className="shell">
        <aside className="sidebar">
          <div className="eyebrow">YOUR BUSINESS</div>
          {tabs.map(([name, Icon]) => (
            <button
              key={name}
              className={
                "nav " +
                (screen === name && role === "Merchant" ? "active" : "")
              }
              onClick={() => {
                setRole("Merchant");
                setScreen(name);
              }}
            >
              <Icon />
              {name}
            </button>
          ))}
          <div className="sidebottom">
            <ShieldCheck size={23} />
            <strong>Built around your business.</strong>Invoice-led financing.
            <br />
            Transparent, every step.
            <br />
            <br />
            <button className="linkbtn" onClick={reset} disabled={busy}>
              <RefreshCw size={12} /> Reset synthetic demo
            </button>
          </div>
        </aside>
        <main className="main">
          <div className="breadcrumb">
            Workspace / {role} / {role === "Merchant" ? screen : "Dashboard"}
          </div>
          <div className="heading">
            <div>
              <h1>{pageTitle}</h1>
              <p className="muted">
                {role === "Merchant"
                  ? `${merchant?.name || "Loading merchant…"} · Kandivali, Mumbai`
                  : "Synthetic operations · All payments are simulated"}
              </p>
            </div>
            <span className="tag gray">
              <Clock size={12} /> 20 DEC 2026
            </span>
          </div>
          {error && (
            <div className="notice error" role="alert">
              {error}{" "}
              <button
                className="linkbtn"
                onClick={() => run(() => loadMerchant(merchantId))}
              >
                Retry connection
              </button>
            </div>
          )}
          {message && (
            <div className="notice" role="status">
              {message}
            </div>
          )}
          {aiDown && (
            <div className="notice">
              AI unavailable · Manual field entry and pre-extracted samples are
              available below. Samples are NOT live AI.
            </div>
          )}
          {role === "Merchant" && screen === "Overview" && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="grid3">
                <Stat
                  label="Settlements · last 30 days"
                  value={money(monthly)}
                  note={`${settlements.length} days of synthetic settlement history`}
                  icon={<TrendingUp />}
                />
                <Stat
                  label="Previous restocks completed"
                  value={String(
                    merchant?.loans.filter(
                      (l: Data) => l.status === "completed",
                    ).length || 0,
                  )}
                  note="Simulated financing history"
                  icon={<CircleCheck />}
                />
                <Stat
                  label="Active outstanding"
                  value={money(
                    merchant?.loans.reduce(
                      (s: number, l: Data) => s + l.outstanding_paise,
                      0,
                    ) || 0,
                  )}
                  note="Repayment from daily settlements"
                  icon={<IndianRupee />}
                />
              </div>
              <section className="hero">
                <div className="herocopy">
                  <span className="tag blue">
                    <Package size={12} /> CREDIT, AT THE RIGHT MOMENT
                  </span>
                  <h2>
                    Your next restock.
                    <br />
                    One invoice away.
                  </h2>
                  <p>
                    Turn a distributor invoice into a clear, short-term credit
                    offer. Keep your shelves stocked and your cash flow moving.
                  </p>
                  <button
                    className="button"
                    onClick={() => setScreen("Invoice intelligence")}
                  >
                    Check my invoice <ArrowRight />
                  </button>
                  <div className="small muted" style={{ marginTop: 13 }}>
                    No hidden fees. You review before accepting.
                  </div>
                </div>
                <div className="invoice-art" aria-hidden="true">
                  <div className="paper">
                    <div className="row">
                      <Receipt size={20} color="#00a7da" />
                      <span className="tag gray">INVOICE</span>
                    </div>
                    <div
                      style={{ marginTop: 16, fontSize: 11, fontWeight: 700 }}
                    >
                      Metro Pharma Distributors
                    </div>
                    <small>MP-2026-2840 · Sample invoice</small>
                    <div className="paperline" />
                    <div className="paperline" style={{ width: "74%" }} />
                    <div className="paperline" />
                    <small>Invoice total</small>
                    <strong>₹28,400.00</strong>
                    <div className="stamp">
                      <ShieldCheck size={17} /> Ready for your review
                    </div>
                  </div>
                </div>
              </section>
              <div className="grid2">
                <section className="card">
                  <div className="sectionhead">
                    <div>
                      <h2>A steady foundation for growth</h2>
                      <p className="small muted">
                        Your last 30 days of settlements · Synthetic
                      </p>
                    </div>
                    <span className="tag blue">SETTLEMENTS</span>
                  </div>
                  {settlements.length ? (
                    <Chart
                      data={settlements
                        .slice(-30)
                        .map((s) => ({ ...s, date: s.date.slice(5) }))}
                    />
                  ) : (
                    <div className="empty">
                      {busy
                        ? "Loading settlements…"
                        : "No settlements available."}
                    </div>
                  )}
                </section>
                <section className="card">
                  <div className="sectionhead">
                    <h2>From invoice to inventory</h2>
                    <ArrowUpRight size={18} color="#009dce" />
                  </div>
                  <p className="small muted">
                    A little support, right when you need it.
                  </p>
                  <div className="steps">
                    {[
                      ["Upload", "Add your distributor invoice."],
                      ["Review", "Understand your offer and costs."],
                      ["Restock", "We simulate paying the distributor."],
                    ].map(([a, b], i) => (
                      <div className="step" key={a}>
                        <div className="stepnum">0{i + 1}</div>
                        <h3>{a}</h3>
                        <p>{b}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
              <section className="card space">
                <div className="row">
                  <div>
                    <h2>Plan your next restock</h2>
                    <p className="small muted">
                      Demand forecast from synthetic sales, with explicit
                      assumptions.
                    </p>
                  </div>
                  <button
                    className="button secondary"
                    onClick={() =>
                      run(async () =>
                        setInsight(
                          await api(`/merchants/${merchantId}/restock-insight`),
                        ),
                      )
                    }
                  >
                    View restock insight <ArrowRight />
                  </button>
                </div>
                {insight && (
                  <div className="space">
                    <p>{insight.narrative}</p>
                    <div className="grid3 space">
                      <Stat
                        label="Days to stockout"
                        value={String(insight.days_to_stockout)}
                        note="At the 7-day demand rate"
                        icon={<Package />}
                      />
                      <Stat
                        label="Recommended financing"
                        value={money(insight.recommended_financing_paise)}
                        note={`Reorder ${insight.reorder_quantity} units`}
                        icon={<Wallet />}
                      />
                      <Stat
                        label="Revenue at risk"
                        value={money(insight.revenue_at_risk_paise)}
                        note={`Demand range ${insight.uncertainty_range.join("–")} units/day`}
                        icon={<TrendingUp />}
                      />
                    </div>
                    <p className="small muted space">
                      {insight.assumptions.join(" · ")} · {insight.source}
                      {!insight.ai_available ? " · AI unavailable" : ""}
                    </p>
                  </div>
                )}
              </section>
            </motion.div>
          )}
          {role === "Merchant" && screen === "Invoice intelligence" && (
            <>
              <div className="grid2">
                <section className="card">
                  <div className="sectionhead">
                    <div>
                      <h2>Let your invoice do the talking</h2>
                      <p className="small muted">
                        AI extracts. Our rules check. You stay in control.
                      </p>
                    </div>
                    <span className="tag blue">INVOICE INTELLIGENCE</span>
                  </div>
                  <label className="formfield" style={{ marginBottom: 16 }}>
                    Demo merchant
                    <select
                      value={merchantId}
                      onChange={(e) => {
                        setMerchantId(Number(e.target.value));
                        setInvoice(null);
                        setAssessment(null);
                        setOffer(null);
                      }}
                    >
                      <option value={1}>
                        Shree Medical &amp; General Store
                      </option>
                      <option value={2}>
                        Synthetic Merchant 02 · Low settlements
                      </option>
                      <option value={3}>
                        Synthetic Merchant 03 · First-time financing
                      </option>
                    </select>
                  </label>
                  <label className="dropzone">
                    <Upload size={32} />
                    <h3>Upload your distributor invoice</h3>
                    <p className="small muted">PDF, PNG or JPEG · up to 5 MB</p>
                    <input
                      aria-label="Upload invoice"
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      disabled={busy}
                      onChange={(e) => {
                        if (e.target.files?.[0]) upload(e.target.files[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <div className="row space">
                    <button
                      className="linkbtn"
                      onClick={() => {
                        setManual(!manual);
                        if (!manualText)
                          setManualText(
                            JSON.stringify(manualTemplate, null, 2),
                          );
                      }}
                    >
                      Enter invoice fields manually
                    </button>
                    <span className="small muted">No auto-approval</span>
                  </div>
                  {manual && (
                    <div className="space">
                      <InvoiceEditor
                        value={manualText}
                        onChange={setManualText}
                      />
                      <button
                        className="button space"
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            const r = await api("/invoices/verify", {
                              merchant_id: merchantId,
                              data: JSON.parse(manualText),
                            });
                            await evaluate(r.invoice);
                            setManual(false);
                          })
                        }
                      >
                        Validate manual fields
                      </button>
                    </div>
                  )}
                </section>
                <section className="card">
                  <span className="tag amber">SYNTHETIC DEMO</span>
                  <h2 className="space">Try a restock story</h2>
                  <p className="small muted">
                    These fields are pre-extracted samples, not a live AI
                    result.
                  </p>
                  <label className="formfield space">
                    Scenario
                    <select
                      value={scenario}
                      onChange={(e) => setScenario(e.target.value)}
                    >
                      {[
                        ["A", "A · Valid pharmacy invoice"],
                        ["B", "B · Duplicate (finance A first)"],
                        ["C", "C · Incorrect invoice total"],
                        ["D", "D · Unknown distributor"],
                        ["E", "E · Low settlement merchant"],
                        ["F", "F · First-time merchant"],
                      ].map(([v, t]) => (
                        <option key={v} value={v}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="button secondary space"
                    onClick={loadSample}
                    disabled={busy}
                  >
                    Load pre-extracted sample (NOT live AI)
                  </button>
                </section>
              </div>
              {invoice ? (
                <section className="card space">
                  <div className="sectionhead">
                    <div>
                      <h2>{invoice.data.invoice_number}</h2>
                      <p className="small muted">
                        {invoice.data.distributor_name} ·{" "}
                        {invoice.data.distributor_gstin}
                      </p>
                    </div>
                    <span className="tag blue">{invoice.source}</span>
                  </div>
                  <div className="tablewrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Invoice field</th>
                          <th>Extracted value</th>
                          <th>Confidence</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          [
                            "Invoice date",
                            invoice.data.invoice_date,
                            "invoice_number",
                          ],
                          [
                            "Subtotal",
                            money(invoice.data.subtotal_paise),
                            "totals",
                          ],
                          ["Tax", money(invoice.data.tax_paise), "totals"],
                          [
                            "Grand total",
                            money(invoice.data.grand_total_paise),
                            "totals",
                          ],
                        ].map(([k, v, c]) => (
                          <tr key={k}>
                            <td>{k}</td>
                            <td>{v}</td>
                            <td>
                              {Math.round(
                                (invoice.data.confidence[c] ??
                                  Math.min(
                                    ...(Object.values(
                                      invoice.data.confidence,
                                    ) as number[]),
                                  )) * 100,
                              )}
                              %
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="tablewrap space">
                    <table>
                      <thead>
                        <tr>
                          <th>Line item</th>
                          <th>Qty</th>
                          <th>Unit price</th>
                          <th>Tax</th>
                          <th>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoice.data.line_items.map((i: Data, n: number) => (
                          <tr key={n}>
                            <td>{i.name}</td>
                            <td>{i.qty}</td>
                            <td>{money(i.unit_price_paise)}</td>
                            <td>{money(i.tax_paise)}</td>
                            <td>{money(i.amount_paise)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {assessment && (
                    <div className="space">
                      <div
                        className={
                          "notice " +
                          (assessment.decision === "eligible"
                            ? "success"
                            : "error")
                        }
                      >
                        <b>
                          {assessment.decision
                            .replaceAll("_", " ")
                            .toUpperCase()}
                        </b>{" "}
                        · Score {assessment.score}/100
                        <br />
                        {assessment.reasons.length
                          ? assessment.reasons.join(" · ")
                          : "All eligibility gates passed. Review your offer before accepting."}
                      </div>
                      <button
                        className="linkbtn"
                        disabled={busy}
                        onClick={() =>
                          run(async () =>
                            setFraudText(
                              await api(`/invoices/${invoice.id}/explanation`),
                            ),
                          )
                        }
                      >
                        Explain validation findings
                      </button>
                      {fraudText && (
                        <p className="small space">
                          {fraudText.text}{" "}
                          <span className="tag gray">{fraudText.source}</span>
                        </p>
                      )}
                      {assessment.warnings.map((w: string) => (
                        <div className="notice" key={w}>
                          {w}
                        </div>
                      ))}
                      <div className="check">
                        <ShieldCheck /> Arithmetic, duplicate, distributor
                        allowlist, exposure, history, affordability and
                        confidence checked.
                      </div>
                      <button
                        className="button space"
                        disabled={busy || assessment.decision !== "eligible"}
                        onClick={newOffer}
                      >
                        Review my offer <ArrowRight />
                      </button>
                    </div>
                  )}
                </section>
              ) : (
                <div className="card space empty">
                  Your extracted invoice and validation findings will appear
                  here.
                </div>
              )}
            </>
          )}
          {role === "Merchant" &&
            screen === "Credit offer" &&
            (offer ? (
              <div className="grid2">
                <div className="stack">
                  <section className="card">
                    <div className="sectionhead">
                      <h2>A clear offer for your next restock</h2>
                      <span className="tag">
                        {offer.partial ? "PARTIAL OFFER" : "ELIGIBLE"} ·
                        SIMULATED
                      </span>
                    </div>
                    <div className="value">{money(offer.principal_paise)}</div>
                    <p className="small muted">
                      Paid directly to your distributor · Offer expires{" "}
                      {new Date(offer.expires_at).toLocaleTimeString("en-IN")}
                    </p>
                    <div className="grid3 space">
                      <div>
                        <p className="small muted">Interest · 18% p.a.</p>
                        <h2>{money(offer.interest_paise)}</h2>
                      </div>
                      <div>
                        <p className="small muted">Total payable</p>
                        <h2>{money(offer.total_paise)}</h2>
                      </div>
                      <div>
                        <p className="small muted">Daily installment</p>
                        <h2>{money(offer.daily_paise)}</h2>
                      </div>
                    </div>
                    <p className="small muted space">
                      {offer.tenure_days} days · Final installment{" "}
                      {money(offer.final_paise)} · No other fees.
                    </p>
                    {offer.partial && (
                      <div className="notice space">
                        Your co-payment: {money(offer.copayment_paise)}. The
                        prototype simulates only the financed distributor
                        payment; co-payment is not collected.
                      </div>
                    )}
                    <label className="consent">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                      />
                      <span>
                        I have reviewed the principal, interest, total, tenure
                        and repayment schedule. I explicitly consent to use of
                        my invoice and settlement data for invoice financing and
                        settlement repayment, including collections capped at
                        10% of daily settlements. Consent v1.
                      </span>
                    </label>
                    <button
                      className="button"
                      disabled={!consent || busy}
                      onClick={accept}
                    >
                      Accept simulated offer <ArrowRight />
                    </button>
                  </section>
                  <section className="card">
                    <h2>Explore the numbers</h2>
                    <p className="small muted">
                      Illustrative calculator. Your accepted offer is the
                      summary above.
                    </p>
                    <label className="formfield space">
                      Principal · {money(amount)}
                      <input
                        aria-label="Simulator principal"
                        type="range"
                        min="10000"
                        max={offer.principal_paise}
                        step="10000"
                        value={amount}
                        onChange={(e) => setAmount(Number(e.target.value))}
                      />
                    </label>
                    <div className="toggle space">
                      {[30, 45].map((d) => (
                        <button
                          className={
                            "button " + (tenure === d ? "" : "secondary")
                          }
                          key={d}
                          onClick={() => setTenure(d)}
                        >
                          {d} days
                        </button>
                      ))}
                    </div>
                    {quotation && (
                      <div className="space">
                        <div className="listrow">
                          <span>Interest</span>
                          <b>{money(quotation.interest_paise)}</b>
                        </div>
                        <div className="listrow">
                          <span>Daily / Final</span>
                          <b>
                            {money(quotation.daily_paise)} /{" "}
                            {money(quotation.final_paise)}
                          </b>
                        </div>
                        <div className="listrow">
                          <span>Total / Settlement burden</span>
                          <b>
                            {money(quotation.total_paise)} /{" "}
                            {(
                              (quotation.burden ?? assessment?.burden ?? 0) *
                              100
                            ).toFixed(2)}
                            %
                          </b>
                        </div>
                      </div>
                    )}
                    <button
                      className="linkbtn space"
                      onClick={newOffer}
                      disabled={busy}
                    >
                      Create refreshed offer for {tenure} days (full eligible
                      amount)
                    </button>
                  </section>
                </div>
                <div className="stack">
                  <section className="card">
                    <h2>Why this offer?</h2>
                    <div className="score">
                      {offer.assessment.score}
                      <span className="small muted"> / 100</span>
                    </div>
                    <p className="small muted">
                      Deterministic eligibility score
                    </p>
                    {Object.entries(offer.assessment.breakdown).map(
                      ([k, v]) => (
                        <div className="space" key={k}>
                          <div className="row small">
                            <span>{k.replaceAll("_", " ")}</span>
                            <b>{Number(v).toFixed(1)}</b>
                          </div>
                          <div className="bar">
                            <span
                              style={{
                                width: `${(Number(v) / ({ cash_flow: 30, history: 25, affordability: 20, invoice_integrity: 15, obligations: 10 }[k] || 30)) * 100}%`,
                              }}
                            />
                          </div>
                        </div>
                      ),
                    )}
                  </section>
                  <section className="card">
                    <div className="soundbox">
                      <div className="logo">
                        pay<span>tm</span>
                      </div>
                      <div className="speaker" />
                    </div>
                    <h2 className="space">Your offer, in your language</h2>
                    <p className="small muted">
                      Listen, understand, then decide.
                    </p>
                    <select
                      className="space"
                      aria-label="Explanation language"
                      value={language}
                      onChange={(e) => {
                        setLanguage(e.target.value);
                        setExplanation(null);
                      }}
                    >
                      <option value="en-IN">English</option>
                      <option value="hi-IN">हिन्दी</option>
                      <option value="mr-IN">मराठी</option>
                    </select>
                    <button
                      className="button secondary space"
                      disabled={busy}
                      onClick={speak}
                    >
                      <Volume2 /> Explain my offer
                    </button>
                    {explanation && (
                      <p className="small space" lang={language}>
                        {explanation.text}
                        <br />
                        <span className="tag gray">
                          {explanation.source}
                          {!explanation.ai_available ? " · AI unavailable" : ""}
                        </span>
                      </p>
                    )}
                    {voiceNote && (
                      <p className="small muted space">{voiceNote}</p>
                    )}
                  </section>
                </div>
              </div>
            ) : (
              <div className="card empty">
                Upload and validate an invoice to see an offer.
                <br />
                <button
                  className="linkbtn"
                  onClick={() => setScreen("Invoice intelligence")}
                >
                  Go to invoice intelligence →
                </button>
              </div>
            ))}
          {role === "Merchant" &&
            screen === "Active restock" &&
            (loan ? (
              <>
                <div className="grid3">
                  <Stat
                    label="Outstanding balance"
                    value={money(loan.outstanding_paise)}
                    note={`Status: ${loan.status}`}
                    icon={<Wallet />}
                  />
                  <Stat
                    label="Collected so far"
                    value={money(loan.total_paise - loan.outstanding_paise)}
                    note="Simulated settlement collections"
                    icon={<CircleCheck />}
                  />
                  <Stat
                    label="Repayment day"
                    value={String(loan.next_day)}
                    note={`${loan.missed} missed days · 3 freezes future credit`}
                    icon={<Clock />}
                  />
                </div>
                <section className="card space">
                  <div className="row">
                    <div>
                      <h2>Distributor payment</h2>
                      <p className="small muted">
                        {loan.disbursed
                          ? "Payment received (simulated)"
                          : "Consent recorded. Ready to simulate payment to the distributor."}
                      </p>
                    </div>
                    <button
                      className="button"
                      disabled={busy || loan.disbursed}
                      onClick={pay}
                    >
                      {loan.disbursed
                        ? "Payment simulated"
                        : "Simulate distributor payment"}
                    </button>
                  </div>
                </section>
                <div className="grid2 space">
                  <section className="card">
                    <h2>Outstanding over time</h2>
                    <Chart
                      data={[
                        { date: "Start", amount_paise: loan.total_paise },
                        ...loan.repayments.map((r: Data, n: number) => ({
                          date: `Day ${r.day_index}`,
                          amount_paise:
                            loan.total_paise -
                            loan.repayments
                              .slice(0, n + 1)
                              .reduce(
                                (s: number, x: Data) => s + x.collected_paise,
                                0,
                              ),
                        })),
                      ]}
                    />
                  </section>
                  <section className="card">
                    <h2>Advance the demo</h2>
                    <p className="small muted">
                      Collections are capped at 10% of settlement and your
                      authorised amount.
                    </p>
                    <div className="formgrid space">
                      <label className="formfield">
                        Daily settlement (₹)
                        <input
                          value={settlementAmount}
                          onChange={(e) => setSettlementAmount(e.target.value)}
                          inputMode="decimal"
                        />
                      </label>
                      <label className="formfield">
                        Authorised daily maximum (₹)
                        <input
                          value={authorizedAmount}
                          onChange={(e) => setAuthorizedAmount(e.target.value)}
                          inputMode="decimal"
                        />
                      </label>
                    </div>
                    <div className="toggle space">
                      <button
                        className="button"
                        disabled={
                          busy || !loan.disbursed || loan.status === "completed"
                        }
                        onClick={() => advance(1)}
                      >
                        Advance 1 day
                      </button>
                      <button
                        className="button secondary"
                        disabled={
                          busy || !loan.disbursed || loan.status === "completed"
                        }
                        onClick={() => advance(7)}
                      >
                        7 days
                      </button>
                    </div>
                    <button
                      className="linkbtn"
                      disabled={
                        busy || !loan.disbursed || loan.status === "completed"
                      }
                      onClick={() => advance(1, true)}
                    >
                      Simulate a missed day
                    </button>
                  </section>
                </div>
                <section className="card space">
                  <h2>Repayment schedule</h2>
                  <p className="small muted">
                    Shortfalls carry forward. Collection never exceeds the
                    remaining balance.
                  </p>
                  <div className="tablewrap space">
                    <table>
                      <thead>
                        <tr>
                          <th>Day</th>
                          <th>Scheduled</th>
                          <th>Due incl. shortfall</th>
                          <th>Collected</th>
                          <th>Shortfall</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Array.from(
                          {
                            length: Math.max(
                              loan.schedule.length,
                              loan.repayments.length,
                            ),
                          },
                          (_, n) => {
                            const r = loan.repayments[n];
                            return (
                              <tr key={n}>
                                <td>{n + 1}</td>
                                <td>{money(loan.schedule[n] || 0)}</td>
                                <td>{r ? money(r.due_paise) : "—"}</td>
                                <td>{r ? money(r.collected_paise) : "—"}</td>
                                <td>{r ? money(r.shortfall_paise) : "—"}</td>
                                <td>
                                  <span
                                    className={
                                      "tag " +
                                      (!r
                                        ? "gray"
                                        : r.status === "paid"
                                          ? ""
                                          : "amber")
                                    }
                                  >
                                    {r?.status || "scheduled"}
                                  </span>
                                </td>
                              </tr>
                            );
                          },
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            ) : (
              <div className="card empty">
                No active restock yet. Review an invoice offer to get started.
              </div>
            ))}
          {role === "Distributor" && (
            <>
              <div className="grid3">
                <Stat
                  label="Distributor"
                  value={dashboard?.name || "Loading…"}
                  note="Seeded distributor allowlist · not GST verification"
                  icon={<Store />}
                />
                <Stat
                  label="Receivables"
                  value={money(dashboard?.receivables_paise)}
                  note="Synthetic invoices less simulated payments"
                  icon={<Receipt />}
                />
                <Stat
                  label="Payments received"
                  value={money(
                    dashboard?.payments?.reduce(
                      (s: number, x: Data) => s + x.amount_paise,
                      0,
                    ),
                  )}
                  note="Simulated payments only"
                  icon={<Wallet />}
                />
              </div>
              <section className="card space">
                <h2>Create or upload an invoice</h2>
                <label className="formfield space">
                  Select merchant
                  <select
                    value={merchantId}
                    onChange={(e) => setMerchantId(Number(e.target.value))}
                  >
                    {Array.from({ length: 20 }, (_, i) => (
                      <option value={i + 1} key={i}>
                        {i === 0
                          ? "Shree Medical & General Store"
                          : `Synthetic Merchant ${String(i + 1).padStart(2, "0")}`}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="formfield space">
                  Upload distributor invoice
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={(e) => {
                      if (e.target.files?.[0]) upload(e.target.files[0]);
                    }}
                  />
                </label>
                <button
                  className="linkbtn space"
                  onClick={() => {
                    setManual(!manual);
                    setManualText(
                      JSON.stringify(
                        {
                          ...manualTemplate,
                          invoice_number: `DIST-${Date.now()}`,
                        },
                        null,
                        2,
                      ),
                    );
                  }}
                >
                  Create invoice with manual fields
                </button>
                {manual && (
                  <>
                    <InvoiceEditor
                      value={manualText}
                      onChange={setManualText}
                    />
                    <button
                      className="button"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await api("/invoices/verify", {
                            merchant_id: merchantId,
                            data: JSON.parse(manualText),
                          });
                          setDashboard(await api("/distributor/1/dashboard"));
                          setManual(false);
                          setMessage("Distributor invoice created.");
                        })
                      }
                    >
                      Create invoice
                    </button>
                  </>
                )}
              </section>
              <section className="card space">
                <h2>Invoice tracking</h2>
                <div className="tablewrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Invoice</th>
                        <th>Merchant</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard?.invoices?.map((i: Data) => (
                        <tr key={i.id}>
                          <td>{i.data.invoice_number}</td>
                          <td>{i.merchant_id}</td>
                          <td>{money(i.data.grand_total_paise)}</td>
                          <td>
                            <span className="tag gray">{i.status}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!dashboard?.invoices?.length && (
                    <div className="empty">
                      {busy ? "Loading invoices…" : "No invoices yet."}
                    </div>
                  )}
                </div>
              </section>
              <section className="card space">
                <h2>Payment history</h2>
                {dashboard?.payments?.length ? (
                  dashboard.payments.map((p: Data) => (
                    <div className="listrow" key={p.id}>
                      <span>
                        Loan #{p.loan_id} · Payment received (simulated)
                      </span>
                      <b>{money(p.amount_paise)}</b>
                    </div>
                  ))
                ) : (
                  <div className="empty">
                    No simulated payments received yet.
                  </div>
                )}
              </section>
            </>
          )}
          {role === "Lending partner" &&
            (dashboard ? (
              <>
                <div className="grid3">
                  <Stat
                    label="Financed principal"
                    value={money(dashboard.financed_paise)}
                    note="Simulated disbursements"
                    icon={<Landmark />}
                  />
                  <Stat
                    label="Outstanding portfolio"
                    value={money(dashboard.outstanding_paise)}
                    note={`${dashboard.active_count} active · ${dashboard.overdue_count} frozen`}
                    icon={<Wallet />}
                  />
                  <Stat
                    label="Collections"
                    value={money(dashboard.collected_paise)}
                    note="Simulated settlement collections"
                    icon={<TrendingUp />}
                  />
                </div>
                <section className="card space">
                  <h2>Score distribution</h2>
                  {Object.entries(dashboard.score_distribution || {}).map(
                    ([k, v]) => (
                      <div className="listrow" key={k}>
                        <span>{k}</span>
                        <b>{String(v)} assessments</b>
                      </div>
                    ),
                  )}
                </section>
                <section className="card space">
                  <h2>Assessments & fraud findings</h2>
                  {dashboard.assessments.length ? (
                    dashboard.assessments.map((a: Data) => (
                      <details className="space" key={a.id}>
                        <summary>
                          Invoice #{a.invoice_id} · {a.score}/100 · {a.decision}
                        </summary>
                        <p className="small space">
                          {a.reasons.length
                            ? a.reasons.join(" · ")
                            : "All deterministic gates passed."}
                        </p>
                        <p className="small muted">
                          {Object.entries(a.breakdown)
                            .map(([k, v]) => `${k}: ${Number(v).toFixed(1)}`)
                            .join(" · ")}
                        </p>
                        <p className="small">{a.warnings.join(" · ")}</p>
                      </details>
                    ))
                  ) : (
                    <div className="empty">
                      No assessments yet. Analyze a merchant invoice first.
                    </div>
                  )}
                </section>
              </>
            ) : (
              <div className="card empty">
                {busy
                  ? "Loading portfolio…"
                  : "Portfolio unavailable. Switch roles to retry."}
              </div>
            ))}
          <footer className="footer">
            <ShieldCheck
              size={13}
              style={{
                display: "inline",
                verticalAlign: "middle",
                marginRight: 5,
              }}
            />
            Illustrative; production needs a regulated lending partner and legal
            review.
            <br />
            No real Paytm, bank, credit bureau, GST or payment integration.
            Synthetic data only.
          </footer>
        </main>
      </div>
      {busy && (
        <div className="busy" role="status">
          Working on it…
        </div>
      )}
    </>
  );
}
