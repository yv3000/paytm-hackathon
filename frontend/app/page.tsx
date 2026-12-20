"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ComponentType } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  LayoutDashboard,
  FileSearch,
  Wallet,
  CircleCheck,
  ShieldCheck,
  RefreshCw,
  TrendingUp,
  Store,
  Clock,
  Receipt,
  Volume2,
  Package,
  Landmark,
  BarChart3,
  FileText,
  History,
  IndianRupee,
  Search,
  Truck,
  ShieldAlert,
  Info,
  AlertTriangle,
  FileWarning,
  Send,
  LogOut,
  ClipboardList,
  Activity,
  MessageSquare,
} from "lucide-react";
import { motion } from "framer-motion";
import InvoiceEditor from "./invoice-editor";
import MerchantGrowth from "./merchant-growth";
import NemotronReview from "./nemotron-review";
import { useAuth } from "./demo-access";
import {
  API,
  Data,
  api,
  applicationStatus,
  dateTime,
  decisionStatus,
  explanationSource,
  fileSize,
  formatCurrencyText,
  humanSource,
  initials,
  invoiceStatus,
  loanStatus,
  money,
  prettyDate,
  repaymentStatus,
  shortDate,
  sourceLabel,
  timeOnly,
} from "./lib";
import {
  BlockSkeleton,
  Chart,
  EmptyState,
  ScoreBars,
  Stat,
  StatSkeleton,
  StatusChip,
  UploadZone,
} from "./components/ui";

type Role = "Merchant" | "Distributor" | "Lending partner";
type IconType = ComponentType<{ size?: number; className?: string }>;

const ROLE_DEFAULT: Record<Role, string> = {
  Merchant: "Overview",
  Distributor: "Dashboard",
  "Lending partner": "Portfolio",
};
const ROLE_META: { id: Role; short: string; icon: IconType }[] = [
  { id: "Merchant", short: "Merchant", icon: Store },
  { id: "Distributor", short: "Distributor", icon: Truck },
  { id: "Lending partner", short: "Lender", icon: Landmark },
];
const NAV_ITEMS: Record<Role, { name: string; icon: IconType }[]> = {
  Merchant: [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Invoice intelligence", icon: FileSearch },
    { name: "Credit offer", icon: Wallet },
    { name: "Financing requests", icon: ClipboardList },
    { name: "Active restock", icon: Receipt },
    { name: "Restock insights", icon: TrendingUp },
    { name: "Business services", icon: Activity },
    { name: "Peer lending", icon: IndianRupee },
  ],
  Distributor: [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Invoices", icon: Receipt },
    { name: "Receivables", icon: Wallet },
    { name: "Payment history", icon: History },
  ],
  "Lending partner": [
    { name: "Portfolio", icon: Landmark },
    { name: "Peer lending", icon: IndianRupee },
    { name: "Approval queue", icon: ClipboardList },
    { name: "Activity", icon: Activity },
    { name: "Assessments", icon: FileSearch },
    { name: "Fraud alerts", icon: ShieldAlert },
    { name: "Repayment collections", icon: IndianRupee },
  ],
};

function FindingList({
  details,
  tone,
}: {
  details?: Data[];
  tone: "bad" | "warn";
}) {
  if (!details?.length) return null;
  return (
    <div className="findinglist">
      {details.map((d, i) => (
        <div className={`finding ${tone}`} key={`${d.code || d.title}-${i}`}>
          <span className="ficon">{tone === "bad" ? "!" : "i"}</span>
          <div>
            <strong>{d.title || (tone === "bad" ? "Check failed" : "Check this")}</strong>
            <p>{d.message}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function SafetyNote() {
  return (
    <div className="checkrow">
      <ShieldCheck />
      <span>
        Arithmetic, duplicate uploads, distributor allowlist, exposure, settlement history, repayment affordability and extraction confidence are checked by rules. AI does not approve financing.
      </span>
    </div>
  );
}

function BreakdownTable({ breakdown }: { breakdown?: Data }) {
  if (!breakdown) return null;
  return <ScoreBars breakdown={breakdown} />;
}

export default function Home() {
  const { account, logout } = useAuth();
  const role: Role = account.role === "merchant" ? "Merchant" : account.role === "distributor" ? "Distributor" : "Lending partner";
  const [screen, setScreen] = useState("Overview");
  const [merchantId, setMerchantId] = useState(1);
  const [distributorId, setDistributorId] = useState(1);
  const [hydrated, setHydrated] = useState(false);

  const [merchants, setMerchants] = useState<Data[]>([]);
  const [distributors, setDistributors] = useState<Data[]>([]);
  const [merchant, setMerchant] = useState<Data | null>(null);
  const [merchantLoading, setMerchantLoading] = useState(true);
  const [settlements, setSettlements] = useState<Data[]>([]);
  const [merchantInvoices, setMerchantInvoices] = useState<Data[]>([]);
  const [activity, setActivity] = useState<Data[]>([]);
  const [invoice, setInvoice] = useState<Data | null>(null);
  const [assessment, setAssessment] = useState<Data | null>(null);
  const [offer, setOffer] = useState<Data | null>(null);
  const [loan, setLoan] = useState<Data | null>(null);
  const [distDash, setDistDash] = useState<Data | null>(null);
  const [portfolio, setPortfolio] = useState<Data | null>(null);
  const [roleLoading, setRoleLoading] = useState(false);

  const [busy, setBusy] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [aiDown, setAiDown] = useState(false);

  const [scenario, setScenario] = useState("A");
  const [tenure, setTenure] = useState(30);
  const [amount, setAmount] = useState(2840000);
  const [quotation, setQuotation] = useState<Data | null>(null);
  const [consent, setConsent] = useState(false);
  const [manual, setManual] = useState(false);
  const [manualText, setManualText] = useState("");
  const [settlementAmount, setSettlementAmount] = useState("41333.33");
  const [authorizedAmount, setAuthorizedAmount] = useState("50000");
  const [language, setLanguage] = useState("en-IN");
  const [explanation, setExplanation] = useState<Data | null>(null);
  const [voiceNote, setVoiceNote] = useState("");
  const [fraudText, setFraudText] = useState<Data | null>(null);
  const [insights, setInsights] = useState<Record<number, Data>>({});
  const [insightLoading, setInsightLoading] = useState(false);

  const [applications, setApplications] = useState<Data[]>([]);
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [lenderFeed, setLenderFeed] = useState<Data[]>([]);
  const [feedError, setFeedError] = useState("");
  const [feedUpdatedAt, setFeedUpdatedAt] = useState("");
  const [applicationFilter, setApplicationFilter] = useState("all");
  const [appPurpose, setAppPurpose] = useState("Restock inventory");
  const [appNote, setAppNote] = useState("");
  const [decisionNotes, setDecisionNotes] = useState<Record<number, string>>({});
  const [distUpdateInvoice, setDistUpdateInvoice] = useState(0);
  const [distUpdateType, setDistUpdateType] = useState("dispatch");
  const [distUpdateNote, setDistUpdateNote] = useState("");

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [distUploadFile, setDistUploadFile] = useState<File | null>(null);
  const [distUploadError, setDistUploadError] = useState("");
  const [distManual, setDistManual] = useState(false);
  const [distManualText, setDistManualText] = useState("");

  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceFilter, setInvoiceFilter] = useState("all");
  const [assessmentFilter, setAssessmentFilter] = useState("all");
  const [assessmentSearch, setAssessmentSearch] = useState("");
  const [collectionFilter, setCollectionFilter] = useState("all");
  const [collectionSearch, setCollectionSearch] = useState("");
  const [fraudSearch, setFraudSearch] = useState("");

  useEffect(() => {
    try {
      const savedScreen = localStorage.getItem("restock.screen");
      const savedMerchant = Number(account.merchant_id || 1);
      const savedDistributor = Number(localStorage.getItem("restock.distributor") || account.distributor_id || 1);
      const valid = NAV_ITEMS[role].some((n) => n.name === savedScreen);
      setScreen(valid && savedScreen ? savedScreen : ROLE_DEFAULT[role]);
      if (savedMerchant >= 1 && savedMerchant <= 20) setMerchantId(savedMerchant);
      if (savedDistributor >= 1 && savedDistributor <= 5) setDistributorId(savedDistributor);
    } catch {
      // Storage can be unavailable in private mode; defaults are fine.
    }
    setHydrated(true);
  }, [account.distributor_id, account.merchant_id, role]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("restock.role", role);
      localStorage.setItem("restock.screen", screen);
      localStorage.setItem("restock.merchant", String(merchantId));
      localStorage.setItem("restock.distributor", String(distributorId));
    } catch {
      // Ignore storage failures.
    }
  }, [hydrated, role, screen, merchantId, distributorId]);

  useEffect(() => {
    let live = true;
    Promise.all([api("/merchants"), api("/distributors")])
      .then(([ms, ds]) => {
        if (!live) return;
        setMerchants(ms);
        setDistributors(ds);
      })
      .catch(() => {
        // The main data request shows a retryable error.
      });
    return () => {
      live = false;
    };
  }, []);

  const loadMerchant = useCallback(async (id: number) => {
    const [m, s, inv, act] = await Promise.all([
      api(`/merchants/${id}`),
      api(`/merchants/${id}/settlements`),
      api(`/merchants/${id}/invoices`),
      api(`/merchants/${id}/activity`),
    ]);
    setMerchant(m);
    setSettlements(s);
    setMerchantInvoices(inv);
    setActivity(act);
    const open = m.loans.find(
      (l: Data) => l.status === "active" || l.status === "defaulted_frozen",
    );
    if (open) setLoan(await api(`/loans/${open.id}/repayments`));
    else setLoan(null);
  }, []);

  const loadApplications = useCallback(async () => {
    setApplicationsLoading(true);
    try {
      const rows = await api("/applications");
      setApplications(rows);
      return rows;
    } finally {
      setApplicationsLoading(false);
    }
  }, []);

  useEffect(() => {
    let live = true;
    setApplicationsLoading(true);
    api("/applications")
      .then((rows) => {
        if (live) setApplications(rows);
      })
      .catch(() => {
        // Role-specific screens surface application loading failures with a retry.
      })
      .finally(() => {
        if (live) setApplicationsLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);

  const loadLenderLive = useCallback(async () => {
    try {
      const [apps, feed] = await Promise.all([api("/applications"), api("/lender/activity")]);
      setApplications(apps);
      setLenderFeed(feed);
      setFeedUpdatedAt(new Date().toISOString());
      setFeedError("");
    } catch (e) {
      setFeedError(e instanceof Error ? e.message : "Could not refresh live activity.");
    }
  }, []);

  useEffect(() => {
    if (role !== "Lending partner") return;
    loadLenderLive();
    const timer = setInterval(loadLenderLive, 5000);
    return () => clearInterval(timer);
  }, [role, loadLenderLive]);

  useEffect(() => {
    if (role !== "Merchant" || !["Financing requests", "Credit offer"].includes(screen)) return;
    const timer = setInterval(() => {
      api("/applications")
        .then((rows) => setApplications(rows))
        .catch(() => {
          // The last loaded request list stays visible if a background refresh fails.
        });
    }, 5000);
    return () => clearInterval(timer);
  }, [role, screen]);

  useEffect(() => {
    let live = true;
    setMerchantLoading(true);
    loadMerchant(merchantId)
      .catch((e) => {
        if (live) setError(e instanceof Error ? e.message : "Could not load merchant data.");
      })
      .finally(() => {
        if (live) setMerchantLoading(false);
      });
    return () => {
      live = false;
    };
  }, [merchantId, loadMerchant]);

  useEffect(() => {
    let live = true;
    if (role === "Distributor") {
      setRoleLoading(true);
      api(`/distributor/${distributorId}/dashboard`)
        .then((d) => {
          if (live) setDistDash(d);
        })
        .catch((e) => {
          if (live) setError(e instanceof Error ? e.message : "Could not load the distributor dashboard.");
        })
        .finally(() => {
          if (live) setRoleLoading(false);
        });
    } else if (role === "Lending partner") {
      setRoleLoading(true);
      api("/lender/portfolio")
        .then((d) => {
          if (live) setPortfolio(d);
        })
        .catch((e) => {
          if (live) setError(e instanceof Error ? e.message : "Could not load the lending portfolio.");
        })
        .finally(() => {
          if (live) setRoleLoading(false);
        });
    } else {
      setRoleLoading(false);
    }
    return () => {
      live = false;
    };
  }, [role, distributorId]);

  useEffect(() => {
    if (role !== "Merchant" || screen !== "Credit offer" || !offer) return;
    let live = true;
    const timer = setTimeout(() => {
      api("/credit/quote", {
        principal_paise: Math.max(10000, amount),
        tenure_days: tenure,
        merchant_id: invoice?.merchant_id || merchantId,
      })
        .then((q) => {
          if (live) setQuotation(q);
        })
        .catch(() => {
          // The offer summary above remains fully usable if the illustrative quote fails.
        });
    }, 200);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [role, screen, offer, amount, tenure, invoice, merchantId]);

  const fetchInsight = useCallback(
    async (id: number, force = false) => {
      setInsightLoading(true);
      try {
        if (!force && insights[id]) return;
        const r = await api(`/merchants/${id}/restock-insight`);
        setInsights((prev) => ({ ...prev, [id]: r }));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not prepare the restock insight.");
      } finally {
        setInsightLoading(false);
      }
    },
    [insights],
  );

  useEffect(() => {
    if (role !== "Merchant" || screen !== "Restock insights") return;
    if (!insights[merchantId]) fetchInsight(merchantId);
  }, [role, screen, merchantId, insights, fetchInsight]);

  const run = async (fn: () => Promise<void>, label = "") => {
    setBusy(true);
    setLoadingLabel(label);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
      setLoadingLabel("");
    }
  };

  const navigate = (name: string) => {
    setScreen(name);
    setError("");
    setMessage("");
  };

  const reset = () =>
    run(async () => {
      await api("/demo/reset", {});
      setInvoice(null);
      setAssessment(null);
      setOffer(null);
      setLoan(null);
      setInsights({});
      setQuotation(null);
      setConsent(false);
      setManual(false);
      setManualText("");
      setDistManual(false);
      setDistManualText("");
      setUploadFile(null);
      setUploadError("");
      setDistUploadFile(null);
      setDistUploadError("");
      setFraudText(null);
      setExplanation(null);
      setVoiceNote("");
      setAiDown(false);
      setMerchantId(1);
      setDistributorId(1);
      setDistUpdateInvoice(0);
      setDistUpdateNote("");
      setAppNote("");
      setDecisionNotes({});
      setApplications([]);
      setLenderFeed([]);
      setScreen(ROLE_DEFAULT[role]);
      await loadMerchant(1);
      const [ms, ds] = await Promise.all([api("/merchants"), api("/distributors")]);
      setMerchants(ms);
      setDistributors(ds);
      await loadApplications();
      setDistDash(null);
      setPortfolio(null);
      if (role === "Distributor") setDistDash(await api("/distributor/1/dashboard"));
      if (role === "Lending partner") {
        setPortfolio(await api("/lender/portfolio"));
        await loadLenderLive();
      }
      setMessage("Synthetic demo reset. Audit history is retained.");
    }, "resetting the demo");

  const retry = () => {
    if (role === "Merchant") {
      run(async () => {
        setMerchantLoading(true);
        await Promise.all([loadMerchant(merchantId), loadApplications()]);
        setMerchantLoading(false);
      });
    } else if (role === "Distributor") {
      run(async () => setDistDash(await api(`/distributor/${distributorId}/dashboard`)));
    } else {
      run(async () => {
        setPortfolio(await api("/lender/portfolio"));
        await loadLenderLive();
      });
    }
  };

  const manualTemplateFor = (mid: number) => {
    const m = merchants.find((x) => x.id === mid) || (merchant?.id === mid ? merchant : null);
    return {
      invoice_number: `MP-2026-${String(Date.now()).slice(-4)}`,
      invoice_date: "2026-12-20",
      due_date: "2027-01-19",
      distributor_name: "Metro Pharma Distributors",
      distributor_gstin: "27ABCDE1234F1Z5",
      merchant_name: m?.name || merchant?.name || "",
      merchant_gstin: m?.gstin || merchant?.gstin || "",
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
  };

  const selectMerchant = (mid: number) => {
    setMerchantId(mid);
    setInvoice(null);
    setAssessment(null);
    setOffer(null);
    setFraudText(null);
    setUploadFile(null);
    setUploadError("");
    setManual(false);
    setManualText("");
    setExplanation(null);
    setVoiceNote("");
    setMessage("");
    setError("");
  };

  const validateFile = (file: File | null, setFile: (f: File | null) => void, setErr: (s: string) => void) => {
    if (!file) {
      setFile(null);
      setErr("");
      return;
    }
    const acceptedType = ["application/pdf", "image/png", "image/jpeg"].includes(file.type);
    const acceptedExt = /\.(pdf|png|jpe?g)$/i.test(file.name);
    if (!acceptedType && !acceptedExt) {
      setErr("That file type is not supported. Choose a PDF, PNG or JPEG invoice.");
      return;
    }
    if (file.size === 0) {
      setErr("That file is empty. Choose a readable invoice file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErr("This file is larger than 5 MB. Choose a smaller invoice file.");
      return;
    }
    setErr("");
    setFile(file);
  };

  const evaluateInvoice = async (i: Data) => {
    const a = await api("/credit/evaluate", { invoice_id: i.id, tenure_days: tenure });
    setInvoice({
      ...i,
      status: a.decision === "eligible" ? "verified" : a.decision === "manual_review" ? "review" : "blocked",
    });
    setAssessment(a);
    setOffer(null);
    setConsent(false);
    setFraudText(null);
    return a;
  };

  const loadSample = () =>
    run(async () => {
      const r = await api("/demo/load-sample-extraction", { scenario });
      if (r.invoice.merchant_id !== merchantId) setMerchantId(r.invoice.merchant_id);
      const a = await evaluateInvoice(r.invoice);
      setUploadFile(null);
      setUploadError("");
      setAiDown(false);
      setScreen("Invoice intelligence");
      if (a.decision === "eligible") {
        setMessage("Pre-extracted sample loaded — this is not a live AI result. The invoice passed eligibility checks.");
      } else {
        setMessage("Pre-extracted sample loaded — this is not a live AI result. Review the findings below.");
      }
    }, "loading the sample");

  const analyzeUpload = () =>
    run(async () => {
      if (!uploadFile) return;
      setInvoice(null);
      setAssessment(null);
      setOffer(null);
      const form = new FormData();
      form.append("file", uploadFile);
      form.append("merchant_id", String(merchantId));
      const r = await api("/invoices/analyze", form);
      if (r.invoice) {
        const a = await evaluateInvoice(r.invoice);
        setUploadFile(null);
        setScreen("Invoice intelligence");
        if (!r.ai_available) {
          setAiDown(true);
          setMessage(r.reason || "Live AI extraction is unavailable right now. Review the fields manually.");
        } else if (a.decision === "eligible") {
          setAiDown(false);
          setMessage("Invoice extracted and passed eligibility checks. Review the offer before accepting.");
        } else {
          setAiDown(false);
          setMessage("Invoice extracted. Review the findings below before continuing.");
        }
      } else {
        setAiDown(true);
        setMessage(
          `${r.message || "Live AI extraction is unavailable right now."}${r.reason ? " " + r.reason : ""} Manual field entry and pre-extracted samples are available below.`,
        );
      }
    }, "analysing the invoice");

  const validateManual = () =>
    run(async () => {
      let parsed: Data;
      try {
        parsed = JSON.parse(manualText);
      } catch {
        throw new Error("Manual fields are not valid JSON. Check for missing commas, quotes or brackets.");
      }
      const r = await api("/invoices/verify", { merchant_id: merchantId, data: parsed });
      setInvoice(r.invoice);
      setAssessment(r.assessment);
      setOffer(null);
      setConsent(false);
      setFraudText(null);
      setManual(false);
      setMessage(
        r.assessment.decision === "eligible"
          ? "Manual invoice validated and passed eligibility checks."
          : "Manual invoice validated. Review the findings below.",
      );
    }, "validating manual fields");

  const newOffer = () =>
    run(async () => {
      if (!invoice) return;
      const r = await api("/credit/offer", { invoice_id: invoice.id, tenure_days: tenure });
      setOffer(r);
      setAmount(r.principal_paise);
      setQuotation(r);
      setConsent(false);
      setExplanation(null);
      setVoiceNote("");
      setScreen("Credit offer");
    }, "preparing the offer");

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
      await Promise.all([loadMerchant(merchantId), loadApplications()]);
      setScreen("Active restock");
      setMessage("Offer accepted. Your simulated distributor payment is ready below.");
    }, "accepting the offer");

  const pay = () =>
    run(async () => {
      if (!loan) return;
      await api(
        "/disbursements/simulate",
        { loan_id: loan.loan_id },
        `disburse-${loan.loan_id}`,
      );
      setLoan(await api(`/loans/${loan.loan_id}/repayments`));
      setActivity(await api(`/merchants/${merchantId}/activity`));
      setMessage("Distributor payment simulated. You can now advance collections below.");
    }, "simulating payment");

  const toPaise = (v: string) => {
    const clean = v.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(clean)) {
      throw new Error("Enter a positive amount with at most two decimal places.");
    }
    const [r, p = ""] = clean.split(".");
    return Number(r) * 100 + Number(p.padEnd(2, "0"));
  };

  const advance = (days: number, miss = false) =>
    run(async () => {
      if (!loan) return;
      const settlementPaise = miss ? 0 : toPaise(settlementAmount);
      const authorizedPaise = toPaise(authorizedAmount);
      await api(
        "/settlements/simulate",
        {
          loan_id: loan.loan_id,
          days,
          start_day: loan.next_day,
          settlement_paise: settlementPaise,
          authorized_paise: authorizedPaise,
        },
        `repay-${loan.loan_id}-${loan.next_day}-${days}-${miss}-${settlementAmount}-${authorizedAmount}`,
      );
      setLoan(await api(`/loans/${loan.loan_id}/repayments`));
      setActivity(await api(`/merchants/${merchantId}/activity`));
    }, "advancing collections");

  const speak = () =>
    run(async () => {
      if (!offer) return;
      const result = await api("/voice/explain", { offer_id: offer.id, language });
      setExplanation(result);
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setVoiceNote("Speech is unavailable in this browser. Read the caption below.");
        return;
      }
      const voices = window.speechSynthesis.getVoices();
      let voice =
        voices.find((v) => v.lang === language) ||
        voices.find((v) => v.lang.startsWith(language.slice(0, 2)));
      let note = "";
      if (!voice && language === "mr-IN") {
        voice = voices.find((v) => v.lang.startsWith("hi"));
        if (voice) note = "Marathi voice is unavailable; using a Hindi voice for the spoken caption.";
      }
      if (!voice) {
        setVoiceNote("No voice is available for this language. The full caption is shown below.");
        return;
      }
      setVoiceNote(note);
      window.speechSynthesis.cancel();
      const speech = new SpeechSynthesisUtterance(result.text);
      speech.voice = voice;
      speech.lang = voice.lang;
      window.speechSynthesis.speak(speech);
    }, "preparing the explanation");

  const analyzeDistributorUpload = () =>
    run(async () => {
      if (!distUploadFile) return;
      const form = new FormData();
      form.append("file", distUploadFile);
      form.append("merchant_id", String(merchantId));
      const r = await api("/invoices/analyze", form);
      if (r.invoice) {
        const a = await api("/credit/evaluate", { invoice_id: r.invoice.id, tenure_days: 30 });
        setDistUploadFile(null);
        setDistDash(await api(`/distributor/${distributorId}/dashboard`));
        const status = invoiceStatus[a.decision === "eligible" ? "verified" : "review"]?.label || "Processed";
        setMessage(
          !r.ai_available
            ? `Invoice added and checked (${status}). Live AI extraction was unavailable, so review the extracted values.`
            : `Invoice added and checked (${status}).`,
        );
      } else {
        setAiDown(true);
        setMessage(
          `${r.message || "Live AI extraction is unavailable right now."}${r.reason ? " " + r.reason : ""} You can create the invoice with manual fields below.`,
        );
      }
    }, "uploading the invoice");

  const createDistributorManual = () =>
    run(async () => {
      let parsed: Data;
      try {
        parsed = JSON.parse(distManualText);
      } catch {
        throw new Error("Manual fields are not valid JSON. Check for missing commas, quotes or brackets.");
      }
      await api("/invoices/verify", { merchant_id: merchantId, data: parsed });
      setDistDash(await api(`/distributor/${distributorId}/dashboard`));
      setDistManual(false);
      setMessage("Distributor invoice created and checked.");
    }, "creating the invoice");

  const submitApplication = () =>
    run(async () => {
      if (!offer) return;
      const invoiceId = offer.invoice_id || invoice?.id;
      if (!invoiceId) throw new Error("Open the invoice offer again before submitting a request.");
      const r = await api(
        "/applications",
        { invoice_id: invoiceId, offer_id: offer.id, purpose: appPurpose, note: appNote },
        `application-${offer.id}`,
      );
      setApplications((prev) => [r, ...prev.filter((x) => x.id !== r.id)]);
      setAppNote("");
      setMessage("Financing request sent. The lending partner will review it before you can accept the offer.");
      setScreen("Financing requests");
    }, "submitting your financing request");

  const decideApplication = (app: Data, decision: "approved" | "rejected") =>
    run(async () => {
      const r = await api(`/applications/${app.id}/decision`, {
        decision,
        note: decisionNotes[app.id] || "",
      });
      setApplications((prev) => prev.map((x) => (x.id === app.id ? r : x)));
      setDecisionNotes((prev) => ({ ...prev, [app.id]: "" }));
      await loadLenderLive();
      setMessage(
        decision === "approved"
          ? `${app.invoice_number} approved. ${app.merchant_name} can now review and accept the offer.`
          : `${app.invoice_number} declined. The merchant can see your note and submit a fresh request.`,
      );
    }, decision === "approved" ? "approving the request" : "declining the request");

  const openApprovedOffer = (app: Data) => {
    if (app.merchant_id) setMerchantId(app.merchant_id);
    setOffer({
      ...(app.offer || {}),
      id: app.offer_id,
      invoice_id: app.invoice_id,
      expires_at: app.offer_expires_at,
    });
    setAmount(app.principal_paise);
    setTenure(app.tenure_days);
    setConsent(false);
    setExplanation(null);
    setVoiceNote("");
    setMessage("");
    setScreen("Credit offer");
  };

  const shareDistributorUpdate = () =>
    run(async () => {
      const invoiceId = distUpdateInvoice || distInvoices[0]?.id;
      if (!invoiceId) throw new Error("Add an invoice before sharing an update with the lender.");
      if (distUpdateNote.trim().length < 2) throw new Error("Add a short update note first.");
      await api("/distributor/updates", {
        invoice_id: invoiceId,
        update_type: distUpdateType,
        note: distUpdateNote,
      });
      setDistDash(await api(`/distributor/${distributorId}/dashboard`));
      setDistUpdateNote("");
      setMessage("Update sent. The lending partner can see it in live activity.");
    }, "sharing the distributor update");

  const monthly = settlements.slice(-30).reduce((s, x) => s + x.amount_paise, 0);
  const completedLoans = merchant?.loans?.filter((l: Data) => l.status === "completed") || [];
  const previousLoans =
    merchant?.loans?.filter((l: Data) => l.status === "completed" || l.status === "defaulted_frozen") || [];
  const outstandingTotal =
    merchant?.loans
      ?.filter((l: Data) => l.status !== "completed")
      .reduce((s: number, l: Data) => s + l.outstanding_paise, 0) || 0;
  const currentDistributor = distributors.find((d) => d.id === distributorId);
  const insight = insights[merchantId];
  const currentApplication = offer ? applications.find((a) => a.offer_id === offer.id) || null : null;
  const pendingApplications = applications.filter((a) => a.status === "pending_lender");
  const applicationCounts = applications.reduce((acc: Record<string, number>, a: Data) => {
    acc[a.status] = (acc[a.status] || 0) + 1;
    return acc;
  }, {});
  const filteredApplications = applications.filter(
    (a) => applicationFilter === "all" || a.status === applicationFilter,
  );

  const identity = useMemo(() => {
    if (role === "Merchant") {
      return {
        name: merchant?.name || "Merchant workspace",
        sub: merchant?.owner_name ? `${merchant.owner_name} · ${merchant.category}` : "Merchant workspace",
      };
    }
    if (role === "Distributor") {
      return {
        name: currentDistributor?.name || distDash?.name || "Distributor workspace",
        sub: "Distributor workspace",
      };
    }
    return { name: account.name, sub: account.org || "Lending partner operations" };
  }, [role, merchant, currentDistributor, distDash, account]);

  const pageTitle = (() => {
    if (screen === "Business services" || screen === "Peer lending") return screen;
    if (role === "Merchant") {
      if (screen === "Overview") return "A good day to grow your business.";
      if (screen === "Invoice intelligence") return "Invoice intelligence";
      if (screen === "Credit offer") return "Your credit offer";
      if (screen === "Financing requests") return "Financing requests";
      if (screen === "Active restock") return "Active restock";
      return "Restock insights";
    }
    if (role === "Distributor") {
      if (screen === "Dashboard") return "Distributor workspace";
      if (screen === "Invoices") return "Invoices";
      if (screen === "Receivables") return "Receivables";
      return "Payment history";
    }
    if (screen === "Portfolio") return "Lending partner portfolio";
    if (screen === "Approval queue") return "Financing approval queue";
    if (screen === "Activity") return "Merchant & distributor activity";
    if (screen === "Assessments") return "Credit assessments";
    if (screen === "Fraud alerts") return "Fraud and risk alerts";
    return "Repayment collections";
  })();

  const pageSubtitle = (() => {
    if (screen === "Business services") return "Explore services suggested from your settlement history.";
    if (screen === "Peer lending") return "Review simulated merchant-to-merchant offers and approvals.";
    if (role === "Merchant") {
      if (screen === "Overview") {
        return merchant
          ? `${merchant.name} · ${merchant.location} · ${merchant.category}`
          : "Loading your business overview…";
      }
      if (screen === "Invoice intelligence") return "Extract invoice fields, verify the arithmetic and understand every check before requesting credit.";
      if (screen === "Credit offer") return "Clear costs, a fixed repayment schedule and your explicit consent before anything moves.";
      if (screen === "Financing requests") return "Follow each request from lender review to an approved restock.";
      if (screen === "Active restock") return "Simulated distributor payment and daily collections from your settlements.";
      return "A cautious demand view to help plan your next order.";
    }
    if (role === "Distributor") {
      const name = currentDistributor?.name || distDash?.name || "Distributor workspace";
      if (screen === "Dashboard") return `${name} · Invoices, receivables and simulated payments`;
      if (screen === "Invoices") return "Every invoice assigned to this distributorship, newest first.";
      if (screen === "Receivables") return "Invoice value still to be received from merchants.";
      return "Simulated payments received against financed invoices.";
    }
    if (screen === "Portfolio") return "Active, overdue and completed restocks across synthetic merchants.";
    if (screen === "Approval queue") return "Review merchant financing requests, with the invoice checks and distributor details beside them.";
    if (screen === "Activity") return "Live merchant and distributor actions. This view refreshes every five seconds.";
    if (screen === "Assessments") return "Deterministic eligibility checks and score breakdowns.";
    if (screen === "Fraud alerts") return "Invoices with a failed gate or warning signal that needs a closer look.";
    return "Daily settlement collections and any shortfalls across the portfolio.";
  })();

  const invoiceConfidenceRows = (i: Data) => {
    const c = i.data.confidence || {};
    const fields: [string, string][] = [
      ["invoice_number", "Invoice number"],
      ["invoice_date", "Invoice date"],
      ["due_date", "Due date"],
      ["distributor_name", "Distributor name"],
      ["distributor_gstin", "Distributor GSTIN"],
      ["merchant_name", "Merchant name"],
      ["merchant_gstin", "Merchant GSTIN"],
      ["line_items", "Line items"],
      ["subtotal", "Subtotal"],
      ["tax", "Tax"],
      ["grand_total", "Grand total"],
    ];
    return fields
      .filter(([key]) => typeof c[key] === "number")
      .map(([key, label]) => ({ key, label, value: Number(c[key]) }));
  };

  const distInvoices: Data[] = distDash?.invoices || [];
  const distPayments: Data[] = distDash?.payments || [];
  const invoiceCounts = distInvoices.reduce((acc: Record<string, number>, r: Data) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});
  const filteredDistInvoices = distInvoices.filter((r) => {
    const q = invoiceSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      String(r.invoice_number || "").toLowerCase().includes(q) ||
      String(r.merchant_name || "").toLowerCase().includes(q) ||
      String(r.merchant_location || "").toLowerCase().includes(q);
    return matchesSearch && (invoiceFilter === "all" || r.status === invoiceFilter);
  });
  const receivableRows = distInvoices.filter((r) => r.receivable_paise > 0);

  const portfolioLoans: Data[] = portfolio?.loans || [];
  const assessments: Data[] = portfolio?.assessments || [];
  const flagged: Data[] = portfolio?.flagged_invoices || [];
  const collections: Data[] = portfolio?.collections || [];
  const decisionCounts = assessments.reduce((acc: Record<string, number>, a: Data) => {
    acc[a.decision] = (acc[a.decision] || 0) + 1;
    return acc;
  }, {});
  const filteredAssessments = assessments.filter((a) => {
    const q = assessmentSearch.trim().toLowerCase();
    const matches =
      !q ||
      String(a.invoice_number || "").toLowerCase().includes(q) ||
      String(a.merchant_name || "").toLowerCase().includes(q);
    return matches && (assessmentFilter === "all" || a.decision === assessmentFilter);
  });
  const filteredFlagged = flagged.filter((f) => {
    const q = fraudSearch.trim().toLowerCase();
    return (
      !q ||
      String(f.invoice_number || "").toLowerCase().includes(q) ||
      String(f.merchant_name || "").toLowerCase().includes(q) ||
      String(f.merchant_location || "").toLowerCase().includes(q)
    );
  });
  const collectionCounts = collections.reduce((acc: Record<string, number>, c: Data) => {
    acc[c.status] = (acc[c.status] || 0) + 1;
    return acc;
  }, {});
  const filteredCollections = collections.filter((c) => {
    const q = collectionSearch.trim().toLowerCase();
    const matches =
      !q ||
      String(c.invoice_number || "").toLowerCase().includes(q) ||
      String(c.merchant_name || "").toLowerCase().includes(q);
    return matches && (collectionFilter === "all" || c.status === collectionFilter);
  });
  const collectionShownTotal = filteredCollections.reduce((s, c) => s + c.collected_paise, 0);

  const distReady = distDash && !roleLoading;
  const portfolioReady = portfolio && !roleLoading;

  return (
    <>
      <div className="prototype">Unofficial hackathon prototype · Simulated · Synthetic data only</div>
      <header className="topbar">
        <div className="brand">
          <div className="logo">
            pay<span>tm</span>
          </div>
          <b>Restock</b>
        </div>
        <div className="topactions">
          <div className="topidentity">
            <div className="avatar" aria-hidden="true">
              {role === "Lending partner" ? "AM" : initials(identity.name)}
            </div>
            <div className="identitytext">
              <strong>{identity.name}</strong>
              <span className="small">{identity.sub}</span>
            </div>
          </div>
          <button className="signoutbtn" type="button" onClick={() => void logout()}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </header>
      <div className="shell">
        <aside className="sidebar" aria-label="Workspace navigation">
          <div className="eyebrow">{role === "Lending partner" ? "LENDING PARTNER" : `${role.toUpperCase()} WORKSPACE`}</div>
          {NAV_ITEMS[role].map(({ name, icon: Icon }) => (
            <button
              key={name}
              type="button"
              className={"nav " + (screen === name ? "active" : "")}
              aria-current={screen === name ? "page" : undefined}
              onClick={() => navigate(name)}
            >
              <Icon size={18} />
              {name}
            </button>
          ))}
          <div className="sidebottom">
            <span className="shieldrow">
              <ShieldCheck size={15} />
            </span>
            <strong>Built around your business.</strong>
            Invoice-led financing with clear costs and no hidden fees.
            <div className="demo-note">
              <button className="linkbtn" onClick={reset} disabled={busy}>
                <RefreshCw size={12} /> Reset synthetic demo
              </button>
            </div>
          </div>
        </aside>
        <main className="main">
          <div className="breadcrumb">Workspace / {role} / {screen}</div>
          <div className="heading">
            <div>
              <h1>{pageTitle}</h1>
              <p className="subtitle">{pageSubtitle}</p>
            </div>
            <span className="datebadge">
              <Clock size={12} /> 20 Dec 2026
            </span>
          </div>

          {role === "Distributor" && (
            <div className="contextbar">
              <label>
                Distributor
                <select
                  aria-label="Select distributor"
                  value={distributorId}
                  onChange={(e) => {
                    setDistributorId(Number(e.target.value));
                    setDistUpdateInvoice(0);
                    setDistUpdateNote("");
                    setInvoiceFilter("all");
                    setInvoiceSearch("");
                    setMessage("");
                    setError("");
                  }}
                >
                  {(distributors.length
                    ? distributors
                    : [{ id: 1, name: "Metro Pharma Distributors" }]
                  ).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {error && (
            <div className="notice error" role="alert">
              <span>{error}</span>
              <button className="linkbtn" onClick={retry} disabled={busy}>
                Retry
              </button>
            </div>
          )}
          {message && (
            <div className="notice" role="status">
              <span>{message}</span>
            </div>
          )}
          {aiDown && (
            <div className="notice warn" role="status">
              <span>
                AI unavailable · Manual field entry and pre-extracted samples are still available. Samples are not live AI.
              </span>
            </div>
          )}

          {((role === "Merchant" && ["Business services","Peer lending"].includes(screen)) || (role === "Lending partner" && screen === "Peer lending")) && <MerchantGrowth screen={screen} />}
          {role === "Merchant" && screen === "Overview" && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              {merchantLoading && !merchant ? (
                <>
                  <div className="grid3">
                    <StatSkeleton />
                    <StatSkeleton />
                    <StatSkeleton />
                  </div>
                  <div className="space">
                    <BlockSkeleton rows={5} />
                  </div>
                </>
              ) : (
                <>
                  <div className="grid3">
                    <Stat
                      label="Settlements · last 30 days"
                      value={money(monthly)}
                      note={`${settlements.length} days of synthetic settlement history`}
                      icon={<TrendingUp />}
                    />
                    <Stat
                      label="Previous restocks completed"
                      value={String(completedLoans.length)}
                      note="Repaid from daily settlements"
                      icon={<CircleCheck />}
                    />
                    <Stat
                      label="Current outstanding"
                      value={money(outstandingTotal)}
                      note={
                        outstandingTotal > 0
                          ? "Being repaid from daily settlements"
                          : "No active or overdue restock"
                      }
                      icon={<IndianRupee />}
                    />
                  </div>

                  <section className="hero">
                    <div className="herocopy">
                      <span className="eyebrow-tag">
                        <Package size={12} /> CREDIT, AT THE RIGHT MOMENT
                      </span>
                      <h2>
                        Your next restock.
                        <br />
                        One invoice away.
                      </h2>
                      <p>
                        Turn a distributor invoice into a clear, short-term credit offer.
                        Keep your shelves stocked and your cash flow moving.
                      </p>
                      <button className="button" onClick={() => navigate("Invoice intelligence")}>
                        Check my invoice <ArrowRight size={16} />
                      </button>
                      <div className="fineprint">
                        No hidden fees. You review the offer before accepting.
                      </div>
                    </div>
                    <div className="invoice-art" aria-hidden="true">
                      <div className="paper">
                        <div className="row">
                          <Receipt size={20} color="#00a7da" />
                          <span className="tag gray">ILLUSTRATIVE INVOICE</span>
                        </div>
                        <div style={{ marginTop: 16, fontSize: 11.5, fontWeight: 700 }}>
                          Metro Pharma Distributors
                        </div>
                        <small>Sample demo invoice · MP-2026-2840</small>
                        <div className="paperline" />
                        <div className="paperline" style={{ width: "74%" }} />
                        <div className="paperline" />
                        <small>Invoice total</small>
                        <strong>₹28,400.00</strong>
                        <div className="stamp">
                          <ShieldCheck size={15} /> Ready for your review
                        </div>
                      </div>
                    </div>
                  </section>

                  <div className="grid2">
                    <section className="card">
                      <div className="sectionhead">
                        <div>
                          <h2>A steady foundation for growth</h2>
                          <p className="small muted">Last 30 days of synthetic settlements</p>
                        </div>
                        <span className="tag">SETTLEMENTS</span>
                      </div>
                      {settlements.length ? (
                        <Chart
                          data={settlements.slice(-30).map((s) => ({
                            ...s,
                            date: shortDate(s.date),
                          }))}
                        />
                      ) : (
                        <div className="empty">No settlement history is available for this merchant.</div>
                      )}
                    </section>
                    <section className="card">
                      <div className="sectionhead">
                        <h2>From invoice to inventory</h2>
                        <ArrowUpRight size={18} color="#009dce" />
                      </div>
                      <p className="small muted">A little support, right when you need it.</p>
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

                  <div className="grid2 even space">
                    <section className="card">
                      <div className="sectionhead">
                        <div>
                          <h2>Your invoice history</h2>
                          <p className="small muted">Distributor invoices on file for this merchant</p>
                        </div>
                        <span className="tag gray">{merchantInvoices.length} invoices</span>
                      </div>
                      {merchantInvoices.length ? (
                        <div className="tablewrap overview-invoices">
                          <table>
                            <thead>
                              <tr>
                                <th>Invoice</th>
                                <th>Distributor</th>
                                <th>Date</th>
                                <th className="num">Amount</th>
                                <th>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {merchantInvoices.slice(0, 6).map((i) => {
                                const st = invoiceStatus[i.status] || { label: "Updated", tone: "neutral" as const };
                                return (
                                  <tr key={i.id}>
                                    <td className="cellstrong">{i.data.invoice_number}</td>
                                    <td>{i.data.distributor_name}</td>
                                    <td>{prettyDate(i.data.invoice_date)}</td>
                                    <td className="num">{money(i.data.grand_total_paise)}</td>
                                    <td>
                                      <StatusChip label={st.label} tone={st.tone} />
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="empty">No invoices yet. Upload one from Invoice intelligence.</div>
                      )}
                    </section>

                    <section className="card">
                      <div className="sectionhead">
                        <div>
                          <h2>Recent restock activity</h2>
                          <p className="small muted">Latest checks, payments and collections</p>
                        </div>
                      </div>
                      {activity.length ? (
                        <div className="activitylist">
                          {activity.slice(0, 6).map((a) => (
                            <div className="actrow" key={a.id}>
                              <span className={`actdot ${a.tone}`} />
                              <div className="actbody">
                                <strong>{a.title}</strong>
                                <span>{a.detail}</span>
                              </div>
                              <span className="acttime">{prettyDate(a.ts)}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="empty">Activity will appear as you upload invoices and review offers.</div>
                      )}
                    </section>
                  </div>

                  <section className="card space">
                    <div className="row wrap">
                      <div>
                        <h2>Plan your next restock</h2>
                        <p className="small muted">
                          Demand forecast from synthetic sales, with explicit assumptions.
                        </p>
                      </div>
                      <button className="button secondary" onClick={() => navigate("Restock insights")}>
                        View restock insight <ArrowRight size={16} />
                      </button>
                    </div>
                  </section>
                </>
              )}
            </motion.div>
          )}

          {role === "Merchant" && screen === "Invoice intelligence" && (
            <>
              <div className="grid2">
                <section className="card">
                  <div className="sectionhead">
                    <div>
                      <h2>Let your invoice do the talking</h2>
                      <p className="small muted">AI extracts. Our rules check. You stay in control.</p>
                    </div>
                    <span className="tag">INVOICE INTELLIGENCE</span>
                  </div>
                  <label className="formfield" style={{ marginBottom: 14 }}>
                    Merchant
                    <select
                      aria-label="Demo merchant"
                      value={merchantId}
                      onChange={(e) => selectMerchant(Number(e.target.value))}
                    >
                      {(merchants.length
                        ? merchants
                        : [
                            { id: 1, name: "Shree Medical & General Store", location: "Kandivali, Mumbai" },
                            { id: 2, name: "Meena Medical & General Store", location: "Borivali, Mumbai" },
                            { id: 3, name: "Imran Medical Store", location: "Kurla, Mumbai" },
                          ]
                      ).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} · {m.location}
                        </option>
                      ))}
                    </select>
                  </label>
                  <UploadZone
                    inputId="merchant-invoice-upload"
                    inputLabel="Upload invoice"
                    file={uploadFile}
                    busy={busy && loadingLabel === "analysing the invoice"}
                    error={uploadError}
                    onFile={(f) => validateFile(f, setUploadFile, setUploadError)}
                    onAnalyze={analyzeUpload}
                  />
                  <div className="row space wrap">
                    <button
                      className="linkbtn"
                      type="button"
                      onClick={() => {
                        setManual(!manual);
                        if (!manualText) setManualText(JSON.stringify(manualTemplateFor(merchantId), null, 2));
                      }}
                    >
                      {manual ? "Hide manual fields" : "Enter invoice fields manually"}
                    </button>
                    <span className="small muted">No auto-approval</span>
                  </div>
                  {manual && (
                    <div className="space">
                      <InvoiceEditor value={manualText} onChange={setManualText} />
                      <button
                        className="button space"
                        disabled={busy}
                        onClick={validateManual}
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
                    These are pre-extracted sample fields, not a live AI result.
                  </p>
                  <label className="formfield space">
                    Scenario
                    <select
                      value={scenario}
                      onChange={(e) => setScenario(e.target.value)}
                    >
                      <option value="A">A · Valid pharmacy invoice</option>
                      <option value="B">B · Duplicate (finance A first)</option>
                      <option value="C">C · Incorrect invoice total</option>
                      <option value="D">D · Unknown distributor</option>
                      <option value="E">E · Low settlement merchant</option>
                      <option value="F">F · First-time merchant</option>
                    </select>
                  </label>
                  <button
                    className="button secondary space"
                    onClick={loadSample}
                    disabled={busy}
                  >
                    Load pre-extracted sample (NOT live AI)
                  </button>
                  <div className="notice space" style={{ marginBottom: 0 }}>
                    <span>
                      Scenario A uses a valid sample invoice. Finance it first, then load scenario B to see the duplicate check.
                    </span>
                  </div>
                </section>
              </div>

              {invoice ? (
                <section className="card space">
                  <div className="sectionhead">
                    <div>
                      <h2>{invoice.data.invoice_number}</h2>
                      <p className="small muted">
                        {invoice.data.distributor_name} · GSTIN {invoice.data.distributor_gstin}
                      </p>
                    </div>
                    <div className="row wrap" style={{ justifyContent: "flex-end" }}>
                      <span className="tag gray">{sourceLabel[invoice.source] || humanSource(invoice.source)}</span>
                      {invoiceStatus[invoice.status] && (
                        <StatusChip
                          label={invoiceStatus[invoice.status].label}
                          tone={invoiceStatus[invoice.status].tone}
                        />
                      )}
                    </div>
                  </div>

                  <div className="kvgrid">
                    <div className="kvitem">
                      <span>Invoice date</span>
                      <strong>{prettyDate(invoice.data.invoice_date)}</strong>
                    </div>
                    <div className="kvitem">
                      <span>Due date</span>
                      <strong>{prettyDate(invoice.data.due_date)}</strong>
                    </div>
                    <div className="kvitem">
                      <span>Merchant</span>
                      <strong>{invoice.data.merchant_name}</strong>
                      <span className="sub">GSTIN {invoice.data.merchant_gstin}</span>
                    </div>
                    <div className="kvitem">
                      <span>Invoice total</span>
                      <strong>{money(invoice.data.grand_total_paise)}</strong>
                      <span className="sub">Subtotal {money(invoice.data.subtotal_paise)} · Tax {money(invoice.data.tax_paise)}</span>
                    </div>
                  </div>

                  <div className="tablewrap space">
                    <table>
                      <thead>
                        <tr>
                          <th>Line item</th>
                          <th className="num">Qty</th>
                          <th className="num">Unit price</th>
                          <th className="num">Tax</th>
                          <th className="num">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoice.data.line_items.map((i: Data, n: number) => (
                          <tr key={n}>
                            <td className="cellstrong">{i.name}</td>
                            <td className="num">{i.qty}</td>
                            <td className="num">{money(i.unit_price_paise)}</td>
                            <td className="num">{money(i.tax_paise)}</td>
                            <td className="num">{money(i.amount_paise)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {invoiceConfidenceRows(invoice).length > 0 && (
                    <div className="tablewrap space">
                      <table>
                        <thead>
                          <tr>
                            <th>Extracted field</th>
                            <th style={{ textAlign: "right" }}>Extraction confidence</th>
                          </tr>
                        </thead>
                        <tbody>
                          {invoiceConfidenceRows(invoice).map((row) => {
                            const pct = Math.round(row.value * 100);
                            const tone = row.value < 0.8 ? "red" : row.value < 0.9 ? "amber" : "";
                            return (
                              <tr key={row.key}>
                                <td>{row.label}</td>
                                <td>
                                  <div className="confidence">
                                    <span className={`confbar ${tone}`}>
                                      <span style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
                                    </span>
                                    <span className="confnum">{pct}%</span>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {assessment && (
                    <div className="space">
                      <div
                        className={`validation ${
                          assessment.decision === "eligible"
                            ? "good"
                            : assessment.decision === "manual_review"
                              ? "warn"
                              : "bad"
                        }`}
                      >
                        <div className="validationhead">
                          <div>
                            <span className="tag gray">ELIGIBILITY CHECK</span>
                            <h2 className="space-sm">
                              {decisionStatus[assessment.decision]?.label || "Checked"}
                            </h2>
                            <p className="small muted">{assessment.decision_note}</p>
                          </div>
                          <span className="scorepill">
                            Score {assessment.score}
                            <small>/ 100</small>
                          </span>
                        </div>
                        <FindingList details={assessment.reason_details} tone="bad" />
                        <FindingList details={assessment.warning_details} tone="warn" />
                        {!assessment.reason_details?.length && !assessment.warning_details?.length && (
                          <p className="small muted">No failed checks and no warning signals.</p>
                        )}
                        <div className="space">
                          <button
                            className="linkbtn"
                            disabled={busy}
                            onClick={() =>
                              run(async () =>
                                setFraudText(await api(`/invoices/${invoice.id}/explanation`)),
                              )
                            }
                          >
                            <Info size={14} /> Explain validation findings
                          </button>
                          <NemotronReview key={invoice.id} invoiceId={invoice.id}/>
                          {fraudText && (
                            <div className="explainbox space-sm">
                              {fraudText.text}
                              <div className="space-sm">
                                <span className="tag gray">
                                  {explanationSource[fraudText.source] || "Template wording"}
                                </span>
                              </div>
                            </div>
                          )}
                          <div className="space-sm">
                            <SafetyNote />
                          </div>
                          <button
                            className="button space"
                            disabled={busy || assessment.decision !== "eligible"}
                            onClick={newOffer}
                          >
                            Review my offer <ArrowRight size={16} />
                          </button>
                          {assessment.decision !== "eligible" && (
                            <p className="small muted" style={{ marginTop: 7 }}>
                              An offer can be prepared only when every eligibility gate passes.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              ) : (
                <div className="card space">
                  <EmptyState
                    title="Your checked invoice will appear here"
                    icon={<FileText size={22} />}
                  >
                    Upload a distributor invoice, validate manual fields, or load a pre-extracted sample to see the extracted values and rule findings.
                  </EmptyState>
                </div>
              )}
            </>
          )}

          {role === "Merchant" && screen === "Credit offer" && (
            <>
              {offer ? (
                <div className="grid2">
                  <div className="stack">
                    <section className="card">
                      <div className="sectionhead">
                        <h2>A clear offer for your next restock</h2>
                        <span className="tag gray">
                          {offer.partial ? "PARTIAL OFFER" : "FULL OFFER"} · SIMULATED
                        </span>
                      </div>
                      <div className="offerbig">{money(offer.principal_paise)}</div>
                      <p className="small muted">
                        Paid directly to your distributor · Offer expires {timeOnly(offer.expires_at)} today
                      </p>
                      <div className="miniplan space">
                        <div>
                          <span>Interest · 18% p.a.</span>
                          <strong>{money(offer.interest_paise)}</strong>
                        </div>
                        <div>
                          <span>Total payable</span>
                          <strong>{money(offer.total_paise)}</strong>
                        </div>
                        <div>
                          <span>Daily installment</span>
                          <strong>{money(offer.daily_paise)}</strong>
                        </div>
                      </div>
                      <p className="small muted space">
                        {offer.tenure_days} days · Final installment {money(offer.final_paise)} · No other fees.
                      </p>
                      {offer.partial && (
                        <div className="notice warn space">
                          <span>
                            Your co-payment is {money(offer.copayment_paise)}. This prototype simulates only the financed distributor payment; the co-payment is not collected.
                          </span>
                        </div>
                      )}
                      {!currentApplication && (
                        <div className="requestbox space">
                          <div className="sectionhead">
                            <div>
                              <span className="tag amber">LENDER APPROVAL</span>
                              <h3 className="space-sm">Request financing approval</h3>
                              <p className="small muted">
                                Tell the lending partner what this restock is for. They review the invoice checks and approve or decline before you can accept.
                              </p>
                            </div>
                          </div>
                          <div className="formgrid">
                            <label className="formfield">
                              Purpose
                              <select
                                aria-label="Financing purpose"
                                value={appPurpose}
                                onChange={(e) => setAppPurpose(e.target.value)}
                              >
                                <option value="Restock inventory">Restock inventory</option>
                                <option value="Supplier payment">Supplier payment</option>
                                <option value="Seasonal stock">Seasonal stock</option>
                                <option value="Working capital">Working capital</option>
                              </select>
                            </label>
                            <label className="formfield">
                              Note for lender
                              <input
                                aria-label="Note for lender"
                                maxLength={300}
                                placeholder="e.g. Medicine stock for the next two weeks"
                                value={appNote}
                                onChange={(e) => setAppNote(e.target.value)}
                              />
                            </label>
                          </div>
                          <button className="button space" disabled={busy} onClick={submitApplication}>
                            <Send size={15} /> Submit financing request
                          </button>
                        </div>
                      )}
                      {currentApplication?.status === "pending_lender" && (
                        <div className="notice warn space">
                          <span>
                            Awaiting lender review since {dateTime(currentApplication.submitted_at)}. Consent and acceptance unlock once the request is approved.
                            <button className="linkbtn" style={{ marginLeft: 8 }} onClick={() => navigate("Financing requests")}>
                              Track request
                            </button>
                          </span>
                        </div>
                      )}
                      {currentApplication?.status === "rejected" && (
                        <div className="notice error space">
                          <span>
                            The lender declined this request{currentApplication.decision_note ? `: ${currentApplication.decision_note}` : "."} You can review your requests or prepare a fresh offer.
                          </span>
                        </div>
                      )}
                      {currentApplication && currentApplication.status !== "pending_lender" && currentApplication.status !== "rejected" && (
                        <div className="notice success space">
                          <span>
                            Approved by {currentApplication.decided_by || "the lending partner"}{currentApplication.decision_note ? `: ${currentApplication.decision_note.replace(/[.!?]+$/, "")}` : ""}.
                            {currentApplication.status === "accepted" ? " This offer has already been accepted." : " Review the consent below, then accept the simulated offer."}
                          </span>
                        </div>
                      )}
                      {currentApplication?.status === "approved" && (
                        <>
                          <label className="consent">
                            <input
                              type="checkbox"
                              checked={consent}
                              onChange={(e) => setConsent(e.target.checked)}
                            />
                            <span>
                              I have reviewed the principal, interest, total, tenure and repayment schedule. I explicitly consent to use of my invoice and settlement data for invoice financing and settlement repayment, including collections capped at 10% of daily settlements. Consent v1.
                            </span>
                          </label>
                          <button className="button" disabled={!consent || busy} onClick={accept}>
                            Accept simulated offer <ArrowRight size={16} />
                          </button>
                        </>
                      )}
                    </section>

                    <section className="card">
                      <h2>Explore other tenures</h2>
                      <p className="small muted">
                        Illustrative calculator. The offer summary above is the one you accept.
                      </p>
                      <label className="formfield space">
                        Principal · {money(amount)}
                        <input
                          aria-label="Simulator principal"
                          type="range"
                          min={10000}
                          max={Math.max(10000, offer.principal_paise)}
                          step={10000}
                          value={Math.min(amount, Math.max(10000, offer.principal_paise))}
                          onChange={(e) => setAmount(Number(e.target.value))}
                        />
                      </label>
                      <div className="toggle space">
                        {[30, 45].map((d) => (
                          <button
                            className={"button smallbtn " + (tenure === d ? "" : "secondary")}
                            key={d}
                            type="button"
                            onClick={() => setTenure(d)}
                          >
                            {d} days
                          </button>
                        ))}
                      </div>
                      {quotation && (
                        <div className="space">
                          <div className="detailrow">
                            <span>Interest</span>
                            <b>{money(quotation.interest_paise)}</b>
                          </div>
                          <div className="detailrow">
                            <span>Daily / final installment</span>
                            <b>
                              {money(quotation.daily_paise)} / {money(quotation.final_paise)}
                            </b>
                          </div>
                          <div className="detailrow">
                            <span>Total / settlement burden</span>
                            <b>
                              {money(quotation.total_paise)} /{" "}
                              {((quotation.burden ?? assessment?.burden ?? 0) * 100).toFixed(2)}%
                            </b>
                          </div>
                        </div>
                      )}
                      <button className="linkbtn space" onClick={newOffer} disabled={busy}>
                        <RefreshCw size={13} /> Refresh offer for {tenure} days using eligibility rules
                      </button>
                    </section>
                  </div>
                  <div className="stack">
                    <section className="card">
                      <h2>Why this offer?</h2>
                      <div className="scorebox space-sm">
                        <div className="scorenumber">
                          {offer.assessment.score}
                          <small> / 100</small>
                        </div>
                        <div>
                          <StatusChip
                            label={decisionStatus[offer.assessment.decision]?.label || "Checked"}
                            tone={decisionStatus[offer.assessment.decision]?.tone || "neutral"}
                          />
                          <p className="small muted" style={{ marginTop: 4 }}>
                            Deterministic eligibility score
                          </p>
                        </div>
                      </div>
                      <BreakdownTable breakdown={offer.assessment.breakdown} />
                    </section>
                    <section className="card">
                      <div className="soundbox">
                        <div className="logo">
                          pay<span>tm</span>
                        </div>
                        <div className="speaker" aria-hidden="true" />
                      </div>
                      <h2>Your offer, in your language</h2>
                      <p className="small muted">Listen and understand before you decide.</p>
                      <label className="formfield space">
                        Explanation language
                        <select
                          aria-label="Explanation language"
                          value={language}
                          onChange={(e) => {
                            setLanguage(e.target.value);
                            setExplanation(null);
                            setVoiceNote("");
                          }}
                        >
                          <option value="en-IN">English</option>
                          <option value="hi-IN">हिन्दी</option>
                          <option value="mr-IN">मराठी</option>
                        </select>
                      </label>
                      <button className="button secondary space" disabled={busy} onClick={speak}>
                        <Volume2 size={16} /> Explain my offer
                      </button>
                      {explanation && (
                        <div className="explainbox space">
                          <p lang={language}>{formatCurrencyText(explanation.text)}</p>
                          {explanation.facts && explanation.source === "ai_generated" && (
                            <div className="explainfacts">
                              <span className="tag gray">Audited wording</span>
                              <p className="space-sm" lang={language}>{explanation.facts}</p>
                            </div>
                          )}
                          <div className="space-sm">
                            <span className="tag gray">
                              {explanationSource[explanation.source] || "Template wording"}
                            </span>
                          </div>
                        </div>
                      )}
                      {voiceNote && <p className="small muted space">{voiceNote}</p>}
                    </section>
                  </div>
                </div>
              ) : (
                <div className="card">
                  <EmptyState
                    title="No offer to review yet"
                    icon={<Wallet size={22} />}
                    action={
                      <button className="button" onClick={() => navigate("Invoice intelligence")}>
                        Go to invoice intelligence <ArrowRight size={16} />
                      </button>
                    }
                  >
                    Upload and check an eligible invoice, then choose “Review my offer” to see the full cost and repayment schedule.
                  </EmptyState>
                </div>
              )}
            </>
          )}

          {role === "Merchant" && screen === "Financing requests" && (
            <>
              <div className="grid3">
                <Stat
                  label="Financing requests"
                  value={String(applications.length)}
                  note="Every invoice-linked request from this demo workspace"
                  icon={<ClipboardList />}
                />
                <Stat
                  label="Awaiting lender review"
                  value={String(pendingApplications.length)}
                  note="The lending partner approves or declines each request"
                  icon={<Clock />}
                />
                <Stat
                  label="Approved and accepted"
                  value={String((applicationCounts.approved || 0) + (applicationCounts.accepted || 0))}
                  note={`${applicationCounts.accepted || 0} accepted into an active restock`}
                  icon={<CircleCheck />}
                />
              </div>
              <section className="card space">
                <div className="sectionhead">
                  <div>
                    <h2>Your financing requests</h2>
                    <p className="small muted">
                      Submit a request from a credit offer, then follow the lender decision here.
                    </p>
                  </div>
                  <span className="tag gray">{applications.length} REQUESTS</span>
                </div>
                {applicationsLoading && !applications.length ? (
                  <BlockSkeleton rows={3} />
                ) : applications.length ? (
                  <div className="requestlist">
                    {applications.map((a) => {
                      const st = applicationStatus[a.status] || { label: "Updated", tone: "neutral" as const };
                      return (
                        <article className="requestcard" key={a.id}>
                          <div className="requesthead">
                            <div>
                              <span className="tag gray">{a.invoice_number || "Invoice"}</span>
                              <h3>{a.merchant_name} · {money(a.principal_paise)}</h3>
                              <p className="small muted">
                                {a.distributor_name} · {a.tenure_days} days · submitted {dateTime(a.submitted_at)}
                              </p>
                            </div>
                            <StatusChip label={st.label} tone={st.tone} />
                          </div>
                          <div className="requestgrid">
                            <div><span>Purpose</span><strong>{a.purpose}</strong></div>
                            <div><span>Principal</span><strong>{money(a.principal_paise)}</strong></div>
                            <div><span>Total payable</span><strong>{money(a.total_paise)}</strong></div>
                            <div><span>Daily installment</span><strong>{money(a.daily_paise)}</strong></div>
                          </div>
                          {a.note && <p className="small muted space-sm">Your note: {a.note}</p>}
                          {a.decision_note && (
                            <div className={`notice ${a.status === "rejected" ? "error" : "success"} space-sm`} style={{ marginBottom: 0 }}>
                              <span>
                                {a.status === "rejected" ? "Lender declined" : "Lender note"} from {a.decided_by || "the lending partner"}: {a.decision_note}
                              </span>
                            </div>
                          )}
                          <div className="row wrap space-sm">
                            {a.status === "pending_lender" && (
                              <span className="small muted">Waiting for lender review. This list refreshes automatically.</span>
                            )}
                            {a.status === "approved" && (
                              <button className="button" onClick={() => openApprovedOffer(a)}>
                                Review approved offer <ArrowRight size={16} />
                              </button>
                            )}
                            {a.status === "accepted" && (
                              <button className="button secondary" onClick={() => navigate("Active restock")}>
                                View active restock
                              </button>
                            )}
                            {a.status === "rejected" && (
                              <button className="button secondary" onClick={() => navigate("Invoice intelligence")}>
                                Start another request
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    title="No financing requests yet"
                    icon={<ClipboardList size={22} />}
                    action={
                      <button className="button" onClick={() => navigate("Invoice intelligence")}>
                        Check an invoice <ArrowRight size={16} />
                      </button>
                    }
                  >
                    Check an eligible invoice, prepare an offer and submit a financing request for lender approval.
                  </EmptyState>
                )}
              </section>
            </>
          )}

          {role === "Merchant" && screen === "Active restock" && (
            <>
              {loan ? (
                <>
                  <div className="grid3">
                    <Stat
                      label="Outstanding balance"
                      value={money(loan.outstanding_paise)}
                      note={
                        loanStatus[loan.status]?.label
                          ? `Status: ${loanStatus[loan.status].label}`
                          : "Current restock"
                      }
                      icon={<Wallet />}
                    />
                    <Stat
                      label="Collected so far"
                      value={money(loan.total_paise - loan.outstanding_paise)}
                      note="Simulated settlement collections"
                      icon={<CircleCheck />}
                    />
                    <Stat
                      label="Next repayment day"
                      value={loan.status === "completed" ? "Completed" : `Day ${loan.next_day} of ${loan.tenure_days}`}
                      note={`${loan.missed} missed ${loan.missed === 1 ? "day" : "days"} · 3 missed days freeze future credit`}
                      icon={<Clock />}
                    />
                  </div>
                  <section className="card space">
                    <div className="row wrap">
                      <div>
                        <h2>Distributor payment</h2>
                        <p className="small muted">
                          {loan.disbursed
                            ? `${money(loan.disbursed_amount_paise)} sent to ${loan.distributor_name || "your distributor"} on ${dateTime(loan.paid_on)} (simulated).`
                            : "Consent recorded. Ready to simulate payment to the distributor."}
                        </p>
                      </div>
                      <button
                        className="button"
                        disabled={busy || loan.disbursed}
                        onClick={pay}
                      >
                        {loan.disbursed ? "Payment simulated" : "Simulate distributor payment"}
                      </button>
                    </div>
                  </section>
                  <div className="grid2 space">
                    <section className="card">
                      <h2>Outstanding over time</h2>
                      <p className="small muted" style={{ marginBottom: 10 }}>
                        Remaining balance after each simulated collection
                      </p>
                      <Chart
                        height={220}
                        data={[
                          { date: "Start", amount_paise: loan.total_paise },
                          ...loan.repayments.map((r: Data, n: number) => ({
                            date: `Day ${r.day_index}`,
                            amount_paise:
                              loan.total_paise -
                              loan.repayments
                                .slice(0, n + 1)
                                .reduce((s: number, x: Data) => s + x.collected_paise, 0),
                          })),
                        ]}
                      />
                    </section>
                    <section className="card">
                      <h2>Advance the demo</h2>
                      <p className="small muted">
                        Collections are capped at 10% of settlements and your authorised daily maximum.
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
                          disabled={busy || !loan.disbursed || loan.status === "completed"}
                          onClick={() => advance(1)}
                        >
                          Advance 1 day
                        </button>
                        <button
                          className="button secondary"
                          disabled={busy || !loan.disbursed || loan.status === "completed"}
                          onClick={() => advance(7)}
                        >
                          7 days
                        </button>
                      </div>
                      <div className="space-sm">
                        <button
                          className="linkbtn"
                          disabled={busy || !loan.disbursed || loan.status === "completed"}
                          onClick={() => advance(1, true)}
                        >
                          Simulate a missed day
                        </button>
                      </div>
                      {loan.status === "defaulted_frozen" && (
                        <div className="notice error space" style={{ marginBottom: 0 }}>
                          <span>Three missed repayment days have frozen future credit for this merchant.</span>
                        </div>
                      )}
                      {loan.status === "completed" && (
                        <div className="notice success space" style={{ marginBottom: 0 }}>
                          <span>This restock is fully repaid. Your available credit limit has been restored.</span>
                        </div>
                      )}
                    </section>
                  </div>
                  <section className="card space">
                    <h2>Repayment schedule</h2>
                    <p className="small muted">
                      Shortfalls carry forward. A collection never exceeds the remaining balance.
                    </p>
                    <div className="tablewrap scroll space">
                      <table>
                        <thead>
                          <tr>
                            <th>Day</th>
                            <th className="num">Scheduled</th>
                            <th className="num">Due incl. shortfall</th>
                            <th className="num">Collected</th>
                            <th className="num">Shortfall</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from(
                            {
                              length: Math.max(loan.schedule?.length || 0, loan.repayments?.length || 0),
                            },
                            (_, n) => {
                              const r = loan.repayments?.[n];
                              const st = r
                                ? repaymentStatus[r.status] || { label: "Updated", tone: "neutral" as const }
                                : { label: "Scheduled", tone: "neutral" as const };
                              return (
                                <tr key={n}>
                                  <td>Day {n + 1}</td>
                                  <td className="num">{money(loan.schedule?.[n] || 0)}</td>
                                  <td className="num">{r ? money(r.due_paise) : "—"}</td>
                                  <td className="num">{r ? money(r.collected_paise) : "—"}</td>
                                  <td className="num">{r ? money(r.shortfall_paise) : "—"}</td>
                                  <td>
                                    <StatusChip label={st.label} tone={st.tone} />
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
                <>
                  <div className="card">
                    <EmptyState
                      title="No active restock"
                      icon={<Receipt size={22} />}
                      action={
                        <button className="button" onClick={() => navigate("Invoice intelligence")}>
                          Check a new invoice <ArrowRight size={16} />
                        </button>
                      }
                    >
                      There is no active or overdue restock for this merchant. Accept an eligible offer to start one.
                    </EmptyState>
                  </div>
                  {previousLoans.length > 0 && (
                    <section className="card space">
                      <h2>Completed and past restocks</h2>
                      <p className="small muted">Repayment history from earlier simulated restocks.</p>
                      <div className="tablewrap space">
                        <table>
                          <thead>
                            <tr>
                              <th>Invoice</th>
                              <th>Status</th>
                              <th className="num">Principal</th>
                              <th className="num">Total payable</th>
                              <th className="num">Outstanding</th>
                            </tr>
                          </thead>
                          <tbody>
                            {previousLoans.map((l: Data) => {
                              const inv = merchantInvoices.find((i) => i.id === l.invoice_id);
                              const st = loanStatus[l.status] || { label: "Closed", tone: "neutral" as const };
                              return (
                                <tr key={l.id}>
                                  <td className="cellstrong">
                                    {inv?.data?.invoice_number || "Restock loan"}
                                    <span className="cellsub">{inv?.data?.distributor_name}</span>
                                  </td>
                                  <td>
                                    <StatusChip label={st.label} tone={st.tone} />
                                  </td>
                                  <td className="num">{money(l.data?.principal_paise || l.total_paise)}</td>
                                  <td className="num">{money(l.total_paise)}</td>
                                  <td className="num">{money(l.outstanding_paise)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}
                </>
              )}
            </>
          )}

          {role === "Merchant" && screen === "Restock insights" && (
            <>
              {insightLoading && !insight ? (
                <BlockSkeleton rows={5} />
              ) : insight ? (
                <>
                  <section className="card">
                    <div className="sectionhead">
                      <div>
                        <h2>Demand outlook for {merchant?.name || "your store"}</h2>
                        <p className="small muted">Synthetic sales pattern · seed 42 + merchant ID</p>
                      </div>
                      <span className="tag gray">
                        {insight.ai_available ? "AI-assisted wording" : "Offline template"}
                      </span>
                    </div>
                    <p>{insight.narrative}</p>
                  </section>
                  <div className="grid4 space">
                    <Stat
                      label="Recent demand"
                      value={`${insight.average_7_days} units/day`}
                      note={`28-day average ${insight.average_28_days}/day`}
                      icon={<TrendingUp />}
                    />
                    <Stat
                      label="Days to stockout"
                      value={String(insight.days_to_stockout)}
                      note={`Current stock ${insight.stock_units} units`}
                      icon={<Clock />}
                    />
                    <Stat
                      label="Suggested reorder"
                      value={`${insight.reorder_quantity} units`}
                      note="To cover 14 days at recent demand"
                      icon={<Package />}
                    />
                    <Stat
                      label="Recommended financing"
                      value={money(insight.recommended_financing_paise)}
                      note="Illustrative, based on reorder quantity"
                      icon={<Wallet />}
                    />
                  </div>
                  <div className="grid2 space">
                    <section className="card">
                      <h2>Daily sales units · last 28 days</h2>
                      <p className="small muted" style={{ marginBottom: 8 }}>Synthetic unit sales</p>
                      <Chart
                        height={220}
                        tooltipMoney={false}
                        data={(insight.sales_units || []).map((v: number, n: number) => ({
                          date: `Day ${n + 1}`,
                          units: v,
                        }))}
                        keyName="units"
                      />
                    </section>
                    <section className="card">
                      <div className="sectionhead">
                        <h2>Planning assumptions</h2>
                        <button
                          className="linkbtn"
                          onClick={() => fetchInsight(merchantId, true)}
                          disabled={insightLoading}
                        >
                          <RefreshCw size={13} /> Refresh forecast
                        </button>
                      </div>
                      <ul className="stepstack" style={{ paddingLeft: 18, margin: 0, color: "#4d6279", fontSize: 12.5 }}>
                        {(insight.assumptions || []).map((a: string) => (
                          <li key={a}>{a}</li>
                        ))}
                      </ul>
                      <div className="notice space" style={{ marginBottom: 0 }}>
                        <span>
                          Revenue at risk: {money(insight.revenue_at_risk_paise)}. Demand range: {insight.uncertainty_range?.join("–")} units/day. Use this as a planning prompt, not a guarantee.
                        </span>
                      </div>
                    </section>
                  </div>
                </>
              ) : (
                <div className="card">
                  <EmptyState
                    title="Could not load the restock insight"
                    icon={<BarChart3 size={22} />}
                    action={
                      <button className="button" onClick={() => fetchInsight(merchantId, true)}>
                        Try again
                      </button>
                    }
                  >
                    The forecast uses synthetic demand data for this merchant.
                  </EmptyState>
                </div>
              )}
            </>
          )}

          {role === "Distributor" && (
            <>
              {!distReady && !distDash ? (
                roleLoading ? (
                  <>
                    <div className="grid3">
                      <StatSkeleton />
                      <StatSkeleton />
                      <StatSkeleton />
                    </div>
                    <div className="space">
                      <BlockSkeleton rows={6} />
                    </div>
                  </>
                ) : (
                  <div className="card">
                    <EmptyState
                      title="Distributor data is unavailable"
                      icon={<Truck size={22} />}
                      action={
                        <button className="button" onClick={retry}>
                          Retry
                        </button>
                      }
                    >
                      Check the connection to the Restock service.
                    </EmptyState>
                  </div>
                )
              ) : distDash ? (
                <>
                  {screen === "Dashboard" && (
                    <>
                      <div className="grid3">
                        <Stat
                          label="Total invoiced"
                          value={money(distDash.total_invoiced_paise)}
                          note={`${distInvoices.length} invoices · including blocked and review`}
                          icon={<Receipt />}
                        />
                        <Stat
                          label="Receivables"
                          value={money(distDash.receivables_paise)}
                          note="Invoice value still to be received (simulated)"
                          icon={<Wallet />}
                        />
                        <Stat
                          label="Payments received"
                          value={money(distDash.payments_received_paise)}
                          note={`${distPayments.length} simulated distributor payments`}
                          icon={<CircleCheck />}
                        />
                      </div>

                      <section className="card space">
                        <div className="sectionhead">
                          <div>
                            <h2>Create or upload an invoice</h2>
                            <p className="small muted">
                              Add an invoice for a merchant. It is checked by the same rules before financing.
                            </p>
                          </div>
                        </div>
                        <div className="grid2 even">
                          <div>
                            <label className="formfield">
                              Merchant
                              <select
                                aria-label="Invoice merchant"
                                value={merchantId}
                                onChange={(e) => {
                                  setMerchantId(Number(e.target.value));
                                  setDistManualText("");
                                }}
                              >
                                {(merchants.length
                                  ? merchants
                                  : [{ id: 1, name: "Shree Medical & General Store" }]
                                ).map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.name} · {m.location}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <div className="space">
                              <UploadZone
                                inputId="distributor-invoice-upload"
                                inputLabel="Upload distributor invoice"
                                title="Upload a distributor invoice"
                                helper="PDF, PNG or JPEG · up to 5 MB"
                                file={distUploadFile}
                                busy={busy && loadingLabel === "uploading the invoice"}
                                error={distUploadError}
                                onFile={(f) => validateFile(f, setDistUploadFile, setDistUploadError)}
                                onAnalyze={analyzeDistributorUpload}
                                analyzeLabel="Upload and check"
                              />
                            </div>
                          </div>
                          <div>
                            <button
                              className="linkbtn"
                              type="button"
                              onClick={() => {
                                setDistManual(!distManual);
                                if (!distManualText) {
                                  setDistManualText(
                                    JSON.stringify(manualTemplateFor(merchantId), null, 2),
                                  );
                                }
                              }}
                            >
                              {distManual ? "Hide manual fields" : "Create invoice with manual fields"}
                            </button>
                            {distManual ? (
                              <>
                                <div className="space">
                                  <InvoiceEditor value={distManualText} onChange={setDistManualText} />
                                </div>
                                <button
                                  className="button space"
                                  disabled={busy}
                                  onClick={createDistributorManual}
                                >
                                  Create invoice
                                </button>
                              </>
                            ) : (
                              <p className="small muted space">
                                Prefer typing the fields? Enter invoice details manually and the same arithmetic, duplicate and credit checks will run.
                              </p>
                            )}
                          </div>
                        </div>
                      </section>

                      <div className="grid2 even space">
                        <section className="card">
                          <div className="sectionhead">
                            <div>
                              <h2>Share a dispatch or payment update</h2>
                              <p className="small muted">The lending partner sees this in live activity.</p>
                            </div>
                            <MessageSquare size={18} color="#009dce" />
                          </div>
                          <div className="stack">
                            <label className="formfield">
                              Invoice for update
                              <select
                                aria-label="Invoice for update"
                                value={distUpdateInvoice || distInvoices[0]?.id || ""}
                                onChange={(e) => setDistUpdateInvoice(Number(e.target.value))}
                              >
                                {distInvoices.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.invoice_number} · {r.merchant_name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="formfield">
                              Update type
                              <select
                                aria-label="Update type"
                                value={distUpdateType}
                                onChange={(e) => setDistUpdateType(e.target.value)}
                              >
                                <option value="dispatch">Dispatch update</option>
                                <option value="delivery">Delivery update</option>
                                <option value="payment_followup">Payment follow-up</option>
                              </select>
                            </label>
                            <label className="formfield">
                              Note for lender
                              <input
                                aria-label="Distributor note for lender"
                                maxLength={300}
                                placeholder="e.g. Two cartons dispatched to the store"
                                value={distUpdateNote}
                                onChange={(e) => setDistUpdateNote(e.target.value)}
                              />
                            </label>
                            <div>
                              <button
                                className="button"
                                disabled={busy || distUpdateNote.trim().length < 2}
                                onClick={shareDistributorUpdate}
                              >
                                <Send size={15} /> Send update to lender
                              </button>
                            </div>
                          </div>
                        </section>
                        <section className="card">
                          <div className="sectionhead">
                            <div>
                              <h2>Updates shared with lender</h2>
                              <p className="small muted">Latest dispatch and payment notes</p>
                            </div>
                            <span className="tag gray">LIVE FEED</span>
                          </div>
                          {(distDash.updates || []).length ? (
                            <div className="activitylist">
                              {(distDash.updates || []).slice(0, 6).map((u: Data) => (
                                <div className="actrow" key={u.id}>
                                  <span className={`actdot ${u.tone === "info" ? "" : u.tone}`} />
                                  <div className="actbody">
                                    <strong>{u.title}</strong>
                                    <span>{u.detail}</span>
                                  </div>
                                  <span className="acttime">{dateTime(u.ts)}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <EmptyState title="No updates shared yet" icon={<MessageSquare size={22} />}>
                              Use the form to tell the lending partner about a dispatch, delivery or payment follow-up.
                            </EmptyState>
                          )}
                        </section>
                      </div>

                      <div className="grid2 even space">
                        <section className="card">
                          <div className="sectionhead">
                            <div>
                              <h2>Recent invoices</h2>
                              <p className="small muted">Latest distributor-assigned invoices</p>
                            </div>
                            <button className="linkbtn" onClick={() => navigate("Invoices")}>
                              View all <ArrowRight size={13} />
                            </button>
                          </div>
                          {distInvoices.length ? (
                            <div className="tablewrap">
                              <table>
                                <thead>
                                  <tr>
                                    <th>Invoice / merchant</th>
                                    <th className="num">Amount</th>
                                    <th>Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {distInvoices.slice(0, 5).map((r) => {
                                    const st = invoiceStatus[r.status] || { label: "Updated", tone: "neutral" as const };
                                    return (
                                      <tr key={r.id}>
                                        <td>
                                          <span className="cellstrong">{r.invoice_number}</span>
                                          <span className="cellsub">
                                            {r.merchant_name} · {prettyDate(r.invoice_date)}
                                          </span>
                                        </td>
                                        <td className="num">{money(r.amount_paise)}</td>
                                        <td>
                                          <StatusChip label={st.label} tone={st.tone} />
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="empty">No invoices assigned yet.</div>
                          )}
                        </section>
                        <section className="card">
                          <div className="sectionhead">
                            <div>
                              <h2>Recent payments received</h2>
                              <p className="small muted">Simulated payments against financed invoices</p>
                            </div>
                            <button className="linkbtn" onClick={() => navigate("Payment history")}>
                              View all <ArrowRight size={13} />
                            </button>
                          </div>
                          {distPayments.length ? (
                            <div className="tablewrap">
                              <table>
                                <thead>
                                  <tr>
                                    <th>Invoice / merchant</th>
                                    <th className="num">Amount</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {distPayments.slice(0, 5).map((p) => (
                                    <tr key={p.id}>
                                      <td>
                                        <span className="cellstrong">{p.invoice_number || "—"}</span>
                                        <span className="cellsub">
                                          {p.merchant_name}
                                          {p.paid_on ? ` · ${dateTime(p.paid_on)}` : ""}
                                        </span>
                                      </td>
                                      <td className="num">{money(p.amount_paise)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="empty">No simulated payments received yet.</div>
                          )}
                        </section>
                      </div>
                    </>
                  )}

                  {screen === "Invoices" && (
                    <section className="card">
                      <div className="sectionhead">
                        <div>
                          <h2>All assigned invoices</h2>
                          <p className="small muted">
                            {filteredDistInvoices.length} of {distInvoices.length} invoices shown
                          </p>
                        </div>
                        <div className="searchbox">
                          <Search />
                          <input
                            aria-label="Search invoices"
                            placeholder="Search invoice, merchant or city"
                            value={invoiceSearch}
                            onChange={(e) => setInvoiceSearch(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="filters" style={{ marginBottom: 14 }}>
                        <button
                          className={"filterbtn " + (invoiceFilter === "all" ? "active" : "")}
                          onClick={() => setInvoiceFilter("all")}
                        >
                          All <b>{distInvoices.length}</b>
                        </button>
                        {Object.entries(invoiceStatus).map(([key, meta]) => (
                          <button
                            key={key}
                            className={"filterbtn " + (invoiceFilter === key ? "active" : "")}
                            onClick={() => setInvoiceFilter(key)}
                          >
                            {meta.label} <b>{invoiceCounts[key] || 0}</b>
                          </button>
                        ))}
                      </div>
                      {filteredDistInvoices.length ? (
                        <div className="tablewrap">
                          <table>
                            <thead>
                              <tr>
                                <th>Invoice</th>
                                <th>Merchant</th>
                                <th>Dates</th>
                                <th className="num">Amount</th>
                                <th className="num">Received</th>
                                <th className="num">Receivable</th>
                                <th>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredDistInvoices.map((r) => {
                                const st = invoiceStatus[r.status] || { label: "Updated", tone: "neutral" as const };
                                return (
                                  <tr key={r.id}>
                                    <td className="cellstrong">{r.invoice_number}</td>
                                    <td>
                                      {r.merchant_name}
                                      <span className="cellsub">{r.merchant_location}</span>
                                    </td>
                                    <td>
                                      Issued {prettyDate(r.invoice_date)}
                                      <span className="cellsub">Due {prettyDate(r.due_date)}</span>
                                    </td>
                                    <td className="num">{money(r.amount_paise)}</td>
                                    <td className="num">{money(r.received_paise)}</td>
                                    <td className="num">{money(r.receivable_paise)}</td>
                                    <td>
                                      <StatusChip label={st.label} tone={st.tone} />
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <EmptyState title="No invoices match these filters" icon={<Search size={22} />}>
                          Try clearing the search or choosing a different status.
                        </EmptyState>
                      )}
                    </section>
                  )}

                  {screen === "Receivables" && (
                    <>
                      <div className="grid3">
                        <Stat
                          label="Total invoiced"
                          value={money(distDash.total_invoiced_paise)}
                          note="All invoices assigned to this distributor"
                          icon={<Receipt />}
                        />
                        <Stat
                          label="Payments received"
                          value={money(distDash.payments_received_paise)}
                          note="Simulated distributor payments received"
                          icon={<CircleCheck />}
                        />
                        <Stat
                          label="Receivables"
                          value={money(distDash.receivables_paise)}
                          note={`${receivableRows.length} invoices with a balance due`}
                          icon={<Wallet />}
                        />
                      </div>
                      <section className="card space">
                        <div className="sectionhead">
                          <div>
                            <h2>Outstanding invoice balances</h2>
                            <p className="small muted">
                              Total invoiced less simulated distributor payments. Blocked or unpaid invoices remain receivable.
                            </p>
                          </div>
                        </div>
                        {receivableRows.length ? (
                          <div className="tablewrap scroll">
                            <table>
                              <thead>
                                <tr>
                                  <th>Invoice</th>
                                  <th>Merchant</th>
                                  <th>Due date</th>
                                  <th className="num">Invoice amount</th>
                                  <th className="num">Received</th>
                                  <th className="num">Receivable</th>
                                  <th>Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {receivableRows.map((r) => {
                                  const st = invoiceStatus[r.status] || { label: "Updated", tone: "neutral" as const };
                                  return (
                                    <tr key={r.id}>
                                      <td className="cellstrong">{r.invoice_number}</td>
                                      <td>
                                        {r.merchant_name}
                                        <span className="cellsub">{r.merchant_location}</span>
                                      </td>
                                      <td>{prettyDate(r.due_date)}</td>
                                      <td className="num">{money(r.amount_paise)}</td>
                                      <td className="num">{money(r.received_paise)}</td>
                                      <td className="num">{money(r.receivable_paise)}</td>
                                      <td>
                                        <StatusChip label={st.label} tone={st.tone} />
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                              <tfoot>
                                <tr>
                                  <td colSpan={5} className="cellstrong">
                                    Total receivables ({receivableRows.length} invoices)
                                  </td>
                                  <td className="num cellstrong">{money(distDash.receivables_paise)}</td>
                                  <td />
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        ) : (
                          <EmptyState title="No outstanding receivables" icon={<CircleCheck size={22} />}>
                            Every assigned invoice has been fully paid by simulated payments.
                          </EmptyState>
                        )}
                      </section>
                    </>
                  )}

                  {screen === "Payment history" && (
                    <section className="card">
                      <div className="sectionhead">
                        <div>
                          <h2>Payments received against financed invoices</h2>
                          <p className="small muted">
                            {distPayments.length} payments · all simulated
                          </p>
                        </div>
                        <span className="tag gray">SIMULATED PAYMENTS</span>
                      </div>
                      {distPayments.length ? (
                        <div className="tablewrap scroll">
                          <table>
                            <thead>
                              <tr>
                                <th>Paid on</th>
                                <th>Invoice</th>
                                <th>Merchant</th>
                                <th className="num">Amount received</th>
                              </tr>
                            </thead>
                            <tbody>
                              {distPayments.map((p) => (
                                <tr key={p.id}>
                                  <td>{p.paid_on ? dateTime(p.paid_on) : "—"}</td>
                                  <td className="cellstrong">{p.invoice_number || "—"}</td>
                                  <td>
                                    {p.merchant_name}
                                    <span className="cellsub">{p.merchant_location}</span>
                                  </td>
                                  <td className="num">{money(p.amount_paise)}</td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr>
                                <td colSpan={3} className="cellstrong">
                                  Total payments received
                                </td>
                                <td className="num cellstrong">{money(distDash.payments_received_paise)}</td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      ) : (
                        <EmptyState title="No payments received yet" icon={<Wallet size={22} />}>
                          When a merchant accepts an offer and the simulated distributor payment completes, it will appear here.
                        </EmptyState>
                      )}
                    </section>
                  )}
                </>
              ) : null}
            </>
          )}

          {role === "Lending partner" && (
            <>
              {!portfolioReady && !portfolio ? (
                roleLoading ? (
                  <>
                    <div className="grid4">
                      <StatSkeleton />
                      <StatSkeleton />
                      <StatSkeleton />
                      <StatSkeleton />
                    </div>
                    <div className="space">
                      <BlockSkeleton rows={6} />
                    </div>
                  </>
                ) : (
                  <div className="card">
                    <EmptyState
                      title="Portfolio is unavailable"
                      icon={<Landmark size={22} />}
                      action={
                        <button className="button" onClick={retry}>
                          Retry
                        </button>
                      }
                    >
                      Check the connection to the Restock service.
                    </EmptyState>
                  </div>
                )
              ) : portfolio ? (
                <>
                  {screen === "Portfolio" && (
                    <>
                      <div className="grid4">
                        <Stat
                          label="Financed principal"
                          value={money(portfolio.financed_paise)}
                          note="Simulated disbursements to distributors"
                          icon={<Landmark />}
                        />
                        <Stat
                          label="Outstanding portfolio"
                          value={money(portfolio.outstanding_paise)}
                          note={`${portfolio.active_count} active · ${portfolio.overdue_count} overdue`}
                          icon={<Wallet />}
                        />
                        <Stat
                          label="Collections"
                          value={money(portfolio.collected_paise)}
                          note="Simulated repayments collected"
                          icon={<TrendingUp />}
                        />
                        <Stat
                          label="Restocks financed"
                          value={String(portfolio.total_loans)}
                          note={`${portfolio.completed_count} completed · ${portfolio.overdue_count} frozen`}
                          icon={<CircleCheck />}
                        />
                      </div>
                      <section className="card space">
                        <div className="sectionhead">
                          <div>
                            <h2>Loan book</h2>
                            <p className="small muted">
                              Every restock, newest first · synthetic merchants only
                            </p>
                          </div>
                          <span className="tag gray">
                            {portfolio.total_loans} LOANS
                          </span>
                        </div>
                        {portfolioLoans.length ? (
                          <div className="tablewrap scroll">
                            <table>
                              <thead>
                                <tr>
                                  <th>Invoice / merchant</th>
                                  <th>Distributor</th>
                                  <th>Status</th>
                                  <th className="num">Principal</th>
                                  <th className="num">Total payable</th>
                                  <th className="num">Collected</th>
                                  <th className="num">Outstanding</th>
                                  <th>Term</th>
                                </tr>
                              </thead>
                              <tbody>
                                {portfolioLoans.map((l) => {
                                  const st = loanStatus[l.status] || { label: "Updated", tone: "neutral" as const };
                                  return (
                                    <tr key={l.id}>
                                      <td className="cellstrong">
                                        {l.invoice_number || "Restock"}
                                        <span className="cellsub">
                                          {l.merchant_name} · {l.merchant_location}
                                        </span>
                                      </td>
                                      <td>{l.distributor_name || "—"}</td>
                                      <td>
                                        <StatusChip label={st.label} tone={st.tone} />
                                      </td>
                                      <td className="num">{money(l.principal_paise)}</td>
                                      <td className="num">{money(l.total_paise)}</td>
                                      <td className="num">{money(l.repaid_paise)}</td>
                                      <td className="num">{money(l.outstanding_paise)}</td>
                                      <td>
                                        {l.tenure_days} days
                                        <span className="cellsub">
                                          {l.status === "completed"
                                            ? "Repaid"
                                            : l.status === "defaulted_frozen"
                                              ? `${l.missed} missed`
                                              : `Next: day ${l.next_day}`}
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <EmptyState title="No restocks yet" icon={<Landmark size={22} />}>
                            Financed invoices will appear here.
                          </EmptyState>
                        )}
                      </section>
                      <div className="grid2 even space">
                        <section className="card">
                          <h2>Score distribution</h2>
                          <p className="small muted">
                            {portfolio.assessments.length} deterministic assessments
                          </p>
                          <div className="space">
                            {Object.entries(portfolio.score_distribution || {}).map(([k, v]) => {
                              const total = Math.max(1, portfolio.assessments.length);
                              const pct = Math.round((Number(v) / total) * 100);
                              return (
                                <div className="barlock" key={k} style={{ marginTop: 11 }}>
                                  <div className="barhead small">
                                    <span>{k}</span>
                                    <b>{String(v)} assessments · {pct}%</b>
                                  </div>
                                  <div className="bar">
                                    <span style={{ width: `${pct}%` }} />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                        <section className="card">
                          <h2>Risk alerts</h2>
                          <p className="small muted">Flagged invoices from deterministic checks</p>
                          <div className="space">
                            <div className="detailrow">
                              <span>Flagged invoices</span>
                              <b>{portfolio.fraud_alerts}</b>
                            </div>
                            <div className="detailrow">
                              <span>Active restocks</span>
                              <b>{portfolio.active_count}</b>
                            </div>
                            <div className="detailrow">
                              <span>Overdue / frozen accounts</span>
                              <b>{portfolio.overdue_count}</b>
                            </div>
                            <div className="detailrow">
                              <span>Completed restocks</span>
                              <b>{portfolio.completed_count}</b>
                            </div>
                          </div>
                          <button className="linkbtn space" onClick={() => navigate("Fraud alerts")}>
                            Review fraud alerts <ArrowRight size={13} />
                          </button>
                        </section>
                      </div>
                      <section className="card space">
                        <div className="sectionhead">
                          <div>
                            <h2>Pending approvals</h2>
                            <p className="small muted">
                              {pendingApplications.length
                                ? `${pendingApplications.length} financing ${pendingApplications.length === 1 ? "request is" : "requests are"} waiting for a lender decision.`
                                : "No financing requests are waiting for review."}
                            </p>
                          </div>
                          <button className="button" onClick={() => navigate("Approval queue")}>
                            Review approval queue <ArrowRight size={16} />
                          </button>
                        </div>
                        {pendingApplications.slice(0, 3).map((a) => (
                          <div className="pendingrow" key={a.id}>
                            <div>
                              <strong>{a.invoice_number} · {a.merchant_name}</strong>
                              <span className="small muted">
                                {a.purpose} · {a.tenure_days} days · submitted {dateTime(a.submitted_at)}
                              </span>
                            </div>
                            <b>{money(a.principal_paise)}</b>
                          </div>
                        ))}
                      </section>
                      <section className="card space">
                        <div className="sectionhead">
                          <div>
                            <h2>Merchant &amp; distributor activity</h2>
                            <p className="small muted">
                              Live shared actions · refreshes every five seconds{feedUpdatedAt ? ` · updated ${timeOnly(feedUpdatedAt)}` : ""}
                            </p>
                          </div>
                          <button className="button secondary smallbtn" onClick={() => navigate("Activity")}>
                            Open activity <ArrowRight size={14} />
                          </button>
                        </div>
                        {feedError ? (
                          <div className="notice error" role="alert" style={{ marginBottom: 0 }}>
                            <span>{feedError}</span>
                            <button className="linkbtn" onClick={() => void loadLenderLive()}>Retry</button>
                          </div>
                        ) : lenderFeed.length ? (
                          <div className="activitylist">
                            {lenderFeed.slice(0, 5).map((event) => (
                              <div className="actrow" key={event.id}>
                                <span className={`actdot ${event.tone === "info" ? "" : event.tone}`} />
                                <div className="actbody">
                                  <strong>{event.title}</strong>
                                  <span>{event.detail}</span>
                                </div>
                                <span className="acttime">{timeOnly(event.ts)}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="empty">Merchant and distributor actions will appear here as they happen.</div>
                        )}
                      </section>
                    </>
                  )}

                  {screen === "Approval queue" && (
                    <>
                      <div className="grid3">
                        <Stat
                          label="Awaiting review"
                          value={String(pendingApplications.length)}
                          note="Approve or decline with a note for the merchant"
                          icon={<ClipboardList />}
                        />
                        <Stat
                          label="Approved"
                          value={String(applicationCounts.approved || 0)}
                          note="Ready for merchant consent and acceptance"
                          icon={<CircleCheck />}
                        />
                        <Stat
                          label="Accepted restocks"
                          value={String(applicationCounts.accepted || 0)}
                          note="Approved offers the merchant has accepted"
                          icon={<Wallet />}
                        />
                      </div>
                      <section className="card space">
                        <div className="sectionhead">
                          <div>
                            <h2>Financing requests</h2>
                            <p className="small muted">
                              Review the request, merchant checks and distributor before deciding.
                            </p>
                          </div>
                          <span className="tag amber">LIVE · UPDATES EVERY 5s</span>
                        </div>
                        <div className="filters" style={{ marginBottom: 14 }}>
                          <button
                            className={"filterbtn " + (applicationFilter === "all" ? "active" : "")}
                            onClick={() => setApplicationFilter("all")}
                          >
                            All <b>{applications.length}</b>
                          </button>
                          {Object.entries(applicationStatus).map(([key, meta]) => (
                            <button
                              key={key}
                              className={"filterbtn " + (applicationFilter === key ? "active" : "")}
                              onClick={() => setApplicationFilter(key)}
                            >
                              {meta.label} <b>{applicationCounts[key] || 0}</b>
                            </button>
                          ))}
                        </div>
                        {filteredApplications.length ? (
                          <div className="requestlist">
                            {filteredApplications.map((a) => {
                              const st = applicationStatus[a.status] || { label: "Updated", tone: "neutral" as const };
                              return (
                                <article className="requestcard" key={a.id} aria-label={`Request ${a.invoice_number}`}>
                                  <div className="requesthead">
                                    <div>
                                      <span className="tag gray">{a.invoice_number || "Invoice"}</span>
                                      <h3>{a.merchant_name} · {money(a.principal_paise)}</h3>
                                      <p className="small muted">
                                        {a.distributor_name} · {a.tenure_days} days · submitted {dateTime(a.submitted_at)}
                                      </p>
                                    </div>
                                    <StatusChip label={st.label} tone={st.tone} />
                                  </div>
                                  <div className="requestgrid">
                                    <div><span>Purpose</span><strong>{a.purpose}</strong></div>
                                    <div><span>Invoice total</span><strong>{money(a.invoice_amount_paise)}</strong></div>
                                    <div><span>Total payable</span><strong>{money(a.total_paise)}</strong></div>
                                    <div><span>Daily installment</span><strong>{money(a.daily_paise)}</strong></div>
                                  </div>
                                  {a.note && <p className="small muted space-sm">Merchant note: {a.note}</p>}
                                  <NemotronReview invoiceId={a.invoice_id}/>
                                  {a.status === "pending_lender" ? (
                                    <div className="decisionbox space">
                                      <label className="formfield">
                                        Lender note (optional)
                                        <input
                                          aria-label={`Lender note for ${a.invoice_number}`}
                                          maxLength={300}
                                          placeholder="e.g. Repayment plan and stock need verified"
                                          value={decisionNotes[a.id] || ""}
                                          onChange={(e) => setDecisionNotes((prev) => ({ ...prev, [a.id]: e.target.value }))}
                                        />
                                      </label>
                                      <div className="row wrap">
                                        <span className="small muted">AI checks are advisory. You make the simulated decision.</span>
                                        <div className="row">
                                          <button
                                            className="button secondary"
                                            disabled={busy}
                                            onClick={() => decideApplication(a, "rejected")}
                                          >
                                            Decline request
                                          </button>
                                          <button
                                            className="button"
                                            disabled={busy}
                                            onClick={() => decideApplication(a, "approved")}
                                          >
                                            Approve request
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className={`notice ${a.status === "rejected" ? "error" : "success"} space-sm`} style={{ marginBottom: 0 }}>
                                      <span>
                                        {a.status === "rejected" ? "Declined" : "Approved"} by {a.decided_by || "the lending partner"}
                                        {a.decided_at ? ` on ${dateTime(a.decided_at)}` : ""}
                                        {a.decision_note ? ` · ${a.decision_note}` : ""}
                                      </span>
                                    </div>
                                  )}
                                </article>
                              );
                            })}
                          </div>
                        ) : (
                          <EmptyState title="No requests match this filter" icon={<ClipboardList size={22} />}>
                            Try another status. New merchant requests appear here automatically.
                          </EmptyState>
                        )}
                      </section>
                    </>
                  )}

                  {screen === "Activity" && (
                    <section className="card">
                      <div className="sectionhead">
                        <div>
                          <h2>Latest shared actions</h2>
                          <p className="small muted">
                            Live shared actions · refreshes every five seconds{feedUpdatedAt ? ` · updated ${timeOnly(feedUpdatedAt)}` : ""}
                          </p>
                        </div>
                        <span className="tag amber">LIVE FEED</span>
                      </div>
                      {feedError && (
                        <div className="notice error" role="alert">
                          <span>{feedError}</span>
                          <button className="linkbtn" onClick={() => void loadLenderLive()}>Retry</button>
                        </div>
                      )}
                      {lenderFeed.length ? (
                        <div className="activitylist">
                          {lenderFeed.map((event) => (
                            <div className="actrow" key={event.id}>
                              <span className={`actdot ${event.tone === "info" ? "" : event.tone}`} />
                              <div className="actbody">
                                <strong>
                                  {event.title}
                                  <span className="actorpill">{event.actor_label}</span>
                                </strong>
                                <span>{event.detail}</span>
                              </div>
                              <span className="acttime">{dateTime(event.ts)}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <EmptyState title="No shared activity yet" icon={<Activity size={22} />}>
                          Merchant financing requests and distributor invoice or dispatch updates will appear here.
                        </EmptyState>
                      )}
                    </section>
                  )}

                  {screen === "Assessments" && (
                    <section className="card">
                      <div className="sectionhead">
                        <div>
                          <h2>All eligibility assessments</h2>
                          <p className="small muted">
                            {filteredAssessments.length} of {assessments.length} assessments shown
                          </p>
                        </div>
                        <div className="searchbox">
                          <Search />
                          <input
                            aria-label="Search assessments"
                            placeholder="Search invoice or merchant"
                            value={assessmentSearch}
                            onChange={(e) => setAssessmentSearch(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="filters" style={{ marginBottom: 14 }}>
                        <button
                          className={"filterbtn " + (assessmentFilter === "all" ? "active" : "")}
                          onClick={() => setAssessmentFilter("all")}
                        >
                          All <b>{assessments.length}</b>
                        </button>
                        {Object.entries(decisionStatus).map(([key, meta]) => (
                          <button
                            key={key}
                            className={"filterbtn " + (assessmentFilter === key ? "active" : "")}
                            onClick={() => setAssessmentFilter(key)}
                          >
                            {meta.label} <b>{decisionCounts[key] || 0}</b>
                          </button>
                        ))}
                      </div>
                      {filteredAssessments.length ? (
                        filteredAssessments.map((a) => {
                          const ds = decisionStatus[a.decision] || { label: "Checked", tone: "neutral" as const };
                          const invSt = invoiceStatus[a.invoice_status] || { label: "Updated", tone: "neutral" as const };
                          return (
                            <details className="assess" key={a.id}>
                              <summary>
                                <span className="assesssummary">
                                  <span className="cellstrong">{a.invoice_number || "Invoice"}</span>
                                  <span>
                                    {a.merchant_name}
                                    <span className="cellsub">{a.merchant_location}</span>
                                  </span>
                                  <span className="small muted">{prettyDate(a.invoice_date)}</span>
                                  <span className="cellstrong">{money(a.amount_paise)}</span>
                                  <StatusChip label={`Score ${a.score}/100`} tone={ds.tone} />
                                  <StatusChip label={ds.label} tone={ds.tone} />
                                  <StatusChip label={invSt.label} tone={invSt.tone} />
                                </span>
                              </summary>
                              <div className="assessbody">
                                <p className="small muted" style={{ marginBottom: 10 }}>
                                  {a.decision_note}
                                </p>
                                <FindingList details={a.reason_details} tone="bad" />
                                <FindingList details={a.warning_details} tone="warn" />
                                {!a.reason_details?.length && !a.warning_details?.length && (
                                  <p className="small muted">All deterministic gates passed with no warning signals.</p>
                                )}
                                <div className="space">
                                  <BreakdownTable breakdown={a.breakdown} />
                                </div>
                                <div className="kvgrid space">
                                  <div className="kvitem">
                                    <span>Available limit</span>
                                    <strong>{money(a.limit_paise)}</strong>
                                  </div>
                                  <div className="kvitem">
                                    <span>Average daily settlements</span>
                                    <strong>{money(a.average_daily_paise)}</strong>
                                  </div>
                                  <div className="kvitem">
                                    <span>Repayment burden</span>
                                    <strong>{((a.burden || 0) * 100).toFixed(2)}%</strong>
                                  </div>
                                </div>
                              </div>
                            </details>
                          );
                        })
                      ) : (
                        <EmptyState title="No assessments match these filters" icon={<Search size={22} />}>
                          Try clearing the search or choosing a different decision.
                        </EmptyState>
                      )}
                    </section>
                  )}

                  {screen === "Fraud alerts" && (
                    <section className="card">
                      <div className="sectionhead">
                        <div>
                          <h2>Flagged invoices</h2>
                          <p className="small muted">
                            {flagged.length} invoices have a failed check or warning. {filteredFlagged.length} shown.
                          </p>
                        </div>
                        <div className="searchbox">
                          <Search />
                          <input
                            aria-label="Search fraud alerts"
                            placeholder="Search invoice or merchant"
                            value={fraudSearch}
                            onChange={(e) => setFraudSearch(e.target.value)}
                          />
                        </div>
                      </div>
                      {filteredFlagged.length ? (
                        filteredFlagged.map((f) => {
                          const ds = decisionStatus[f.decision] || { label: "Checked", tone: "neutral" as const };
                          const invSt = invoiceStatus[f.invoice_status] || { label: "Updated", tone: "neutral" as const };
                          return (
                            <div className={`alertcard ${f.reasons?.length ? "bad" : "warn"}`} key={`${f.invoice_id}-${f.assessment_id}`}>
                              <div className="alerthead">
                                <div>
                                  <strong className="title">
                                    {f.invoice_number} · {f.merchant_name}
                                  </strong>
                                  <span className="small muted">
                                    {f.merchant_location} · {prettyDate(f.invoice_date)} · {money(f.amount_paise)}
                                  </span>
                                </div>
                                <div className="row wrap" style={{ gap: 6 }}>
                                  <StatusChip label={`Score ${f.score}/100`} tone={ds.tone} />
                                  <StatusChip label={ds.label} tone={ds.tone} />
                                  <StatusChip label={invSt.label} tone={invSt.tone} />
                                </div>
                              </div>
                              <FindingList details={f.reason_details} tone="bad" />
                              <FindingList details={f.warning_details} tone="warn" />
                            </div>
                          );
                        })
                      ) : (
                        <EmptyState title="No fraud alerts match your search" icon={<Search size={22} />}>
                          Try a different invoice number or merchant name.
                        </EmptyState>
                      )}
                    </section>
                  )}

                  {screen === "Repayment collections" && (
                    <section className="card">
                      <div className="sectionhead">
                        <div>
                          <h2>Daily repayment collections</h2>
                          <p className="small muted">
                            {collections.length} collection attempts · {portfolio.collected_paise ? money(portfolio.collected_paise) : "₹0.00"} collected in total (simulated)
                          </p>
                        </div>
                        <div className="searchbox">
                          <Search />
                          <input
                            aria-label="Search collections"
                            placeholder="Search invoice or merchant"
                            value={collectionSearch}
                            onChange={(e) => setCollectionSearch(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="filters" style={{ marginBottom: 14 }}>
                        <button
                          className={"filterbtn " + (collectionFilter === "all" ? "active" : "")}
                          onClick={() => setCollectionFilter("all")}
                        >
                          All <b>{collections.length}</b>
                        </button>
                        {Object.entries(repaymentStatus)
                          .filter(([key]) => key !== "scheduled")
                          .map(([key, meta]) => (
                            <button
                              key={key}
                              className={"filterbtn " + (collectionFilter === key ? "active" : "")}
                              onClick={() => setCollectionFilter(key)}
                            >
                              {meta.label} <b>{collectionCounts[key] || 0}</b>
                            </button>
                          ))}
                      </div>
                      {filteredCollections.length ? (
                        <div className="tablewrap scroll">
                          <table>
                            <thead>
                              <tr>
                                <th>Loan / invoice</th>
                                <th>Merchant</th>
                                <th>Day</th>
                                <th className="num">Due</th>
                                <th className="num">Collected</th>
                                <th className="num">Shortfall</th>
                                <th>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredCollections.map((c) => {
                                const st = repaymentStatus[c.status] || { label: "Updated", tone: "neutral" as const };
                                return (
                                  <tr key={c.id}>
                                    <td className="cellstrong">{c.invoice_number || "Restock"}</td>
                                    <td>{c.merchant_name}</td>
                                    <td>Day {c.day_index}</td>
                                    <td className="num">{money(c.due_paise)}</td>
                                    <td className="num">{money(c.collected_paise)}</td>
                                    <td className="num">{money(c.shortfall_paise)}</td>
                                    <td>
                                      <StatusChip label={st.label} tone={st.tone} />
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                            <tfoot>
                              <tr>
                                <td colSpan={4} className="cellstrong">
                                  {collectionFilter === "all" && !collectionSearch
                                    ? "Total collected (all collections)"
                                    : `Collected in filtered view (${filteredCollections.length} of ${collections.length})`}
                                </td>
                                <td className="num cellstrong">{money(collectionShownTotal)}</td>
                                <td colSpan={2} />
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      ) : (
                        <EmptyState title="No collections match these filters" icon={<Search size={22} />}>
                          Try clearing the search or choosing a different repayment status.
                        </EmptyState>
                      )}
                    </section>
                  )}
                </>
              ) : null}
            </>
          )}

          <footer className="footer">
            <ShieldCheck size={13} className="footericon" />
            Illustrative prototype. Production needs a regulated lending partner and legal review.
            <br />
            No real Paytm, bank, credit bureau, GST or payment integration. Synthetic data only.
          </footer>
        </main>
      </div>
      {busy && (
        <div className="busy" role="status" aria-live="polite">
          <RefreshCw size={13} className="spin" />
          {loadingLabel ? `Working: ${loadingLabel}…` : "Working on it…"}
        </div>
      )}
    </>
  );
}
