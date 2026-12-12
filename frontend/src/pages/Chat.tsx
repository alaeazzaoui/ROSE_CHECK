import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Flag, Loader2, MessageSquare, RotateCcw, Send, ShieldCheck, ThumbsDown, ThumbsUp } from "lucide-react";
import { ReportProblemDialog } from "@/components/ReportProblem";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import BottomNav from "@/components/BottomNav";
import RoboMascot from "@/components/RoboMascot";
import { api } from "@/lib/api";

type Lang = "fr" | "ar" | "en";
type Source = { title: string; org?: string; page_label?: string; url?: string | null };
type ChatOut = {
  answer: string;
  language: Lang;
  kind: string;
  situation: string | null;
  sources: Source[];
  interaction_id: string;
};
type Msg = {
  role: "user" | "bot";
  text: string;
  situation?: string | null;
  sources?: Source[];
  interactionId?: string;
  rating?: 1 | -1;
};

const TEXTS = {
  fr: {
    title: "Assistant RoseCheck",
    subtitle: "Questions sur la prévention et le dépistage du cancer du sein",
    placeholder: "Écrivez votre question...",
    send: "Envoyer",
    newChat: "Nouvelle conversation",
    error: "Une erreur est survenue. Veuillez réessayer.",
    welcome:
      "Bonjour ! Je peux répondre à vos questions sur la prévention du cancer du sein, l'auto-examen et le dépistage. Je ne pose aucun diagnostic.",
    sources: "Sources",
    disclaimer:
      "L'assistant ne pose aucun diagnostic et ne remplace pas un professionnel de santé. Prototype à données fictives.",
    suggestions: [
      "Comment faire l'auto-examen des seins ?",
      "Quels sont les signes d'alerte ?",
      "Qu'est-ce que la classification BI-RADS ?",
    ],
    helpful: "Réponse utile",
    notHelpful: "Réponse peu utile",
    thanks: "Merci pour votre retour",
    consentTitle: "Avant de commencer",
    consentText: [
      "Votre question est transmise à un service d'intelligence artificielle externe (Google Gemini) qui rédige la réponse à partir de sources médicales validées.",
      "Le texte de vos messages n'est pas enregistré dans notre base : seules des informations techniques (thème, langue, durée) le sont.",
      "Ne saisissez ni nom, ni numéro de téléphone, ni autre information permettant de vous identifier.",
    ],
    consentBtn: "J'accepte et je continue",
    consentError: "Impossible d'enregistrer votre choix. Réessayez.",
  },
  en: {
    title: "RoseCheck Assistant",
    subtitle: "Questions about breast cancer prevention and screening",
    placeholder: "Type your question...",
    send: "Send",
    newChat: "New conversation",
    error: "Something went wrong. Please try again.",
    welcome:
      "Hello! I can answer your questions about breast cancer prevention, self-examination and screening. I do not provide any diagnosis.",
    sources: "Sources",
    disclaimer:
      "The assistant does not provide any diagnosis and does not replace a health professional. Prototype with fictional data.",
    suggestions: [
      "How do I do a breast self-exam?",
      "What are the warning signs?",
      "What is the BI-RADS classification?",
    ],
    helpful: "Helpful answer",
    notHelpful: "Unhelpful answer",
    thanks: "Thanks for your feedback",
    consentTitle: "Before you start",
    consentText: [
      "Your question is sent to an external artificial intelligence service (Google Gemini) that writes the answer from validated medical sources.",
      "The text of your messages is not stored in our database: only technical information (topic, language, duration) is.",
      "Do not enter your name, phone number or any other information that could identify you.",
    ],
    consentBtn: "I agree and continue",
    consentError: "Your choice could not be saved. Please try again.",
  },
  ar: {
    title: "مساعد RoseCheck",
    subtitle: "أسئلة حول الوقاية والكشف المبكر عن سرطان الثدي",
    placeholder: "اكتبي سؤالك...",
    send: "إرسال",
    newChat: "محادثة جديدة",
    error: "حدث خطأ. يرجى المحاولة مرة أخرى.",
    welcome:
      "مرحبا! يمكنني الإجابة عن أسئلتك حول الوقاية من سرطان الثدي والفحص الذاتي والكشف المبكر. لا أقدم أي تشخيص.",
    sources: "المصادر",
    disclaimer:
      "المساعد لا يقدم أي تشخيص ولا يعوض استشارة مختص في الصحة. نموذج تجريبي ببيانات وهمية.",
    suggestions: [
      "كيف أقوم بالفحص الذاتي للثدي؟",
      "ما هي علامات الإنذار؟",
      "ما هو تصنيف BI-RADS؟",
    ],
    helpful: "إجابة مفيدة",
    notHelpful: "إجابة غير مفيدة",
    thanks: "شكرا على رأيك",
    consentTitle: "قبل أن نبدأ",
    consentText: [
      "يتم إرسال سؤالك إلى خدمة ذكاء اصطناعي خارجية (Google Gemini) تكتب الإجابة انطلاقا من مصادر طبية موثقة.",
      "لا يتم حفظ نص رسائلك في قاعدة بياناتنا، بل معلومات تقنية فقط (الموضوع، اللغة، المدة).",
      "لا تكتبي اسمك أو رقم هاتفك أو أي معلومة تدل على هويتك.",
    ],
    consentBtn: "أوافق وأتابع",
    consentError: "تعذر حفظ اختيارك. أعيدي المحاولة.",
  },
} as const;

const card = "rounded-3xl border shadow-sm";

function botStyle(situation?: string | null) {
  if (situation === "urgent" || situation === "distress") return "border-red-200 bg-red-50";
  if (situation === "alert_sign") return "border-amber-200 bg-amber-50";
  return "border-pink-100 bg-white";
}

export default function Chat() {
  const { t, i18n } = useTranslation();
  const code = (i18n.language || "fr").slice(0, 2);
  const lang: Lang = code === "ar" || code === "en" ? code : "fr";
  const tx = TEXTS[lang];

  const [messages, setMessages] = useState<Msg[]>([]);
  const [reportFor, setReportFor] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState<boolean | null>(null);
  const [consentError, setConsentError] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<{ granted: boolean }>("/api/chat/consent")
      .then((c) => setConsent(c.granted))
      .catch(() => setConsent(false));
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, loading]);

  async function accept() {
    setConsentError(false);
    try {
      await api("/api/chat/consent", { granted: true });
      setConsent(true);
    } catch {
      setConsentError(true);
    }
  }

  async function send(raw: string) {
    const text = raw.trim();
    if (!text || loading) return;
    // Contexte : les 3 dernières questions de cette conversation (jamais stockées sur le serveur).
    const history = messages.filter((m) => m.role === "user").slice(-3).map((m) => m.text);
    setMessages((m) => [...m, { role: "user", text }]);
    setInput("");
    setLoading(true);
    try {
      const res = await api<ChatOut>("/api/chat/message", { message: text, history });
      setMessages((m) => [
        ...m,
        {
          role: "bot",
          text: res.answer,
          situation: res.situation,
          sources: res.sources,
          interactionId: res.interaction_id,
        },
      ]);
    } catch {
      setMessages((m) => [...m, { role: "bot", text: tx.error }]);
    } finally {
      setLoading(false);
    }
  }

  async function rate(index: number, value: 1 | -1) {
    const target = messages[index];
    if (!target?.interactionId || target.rating) return;
    try {
      await api("/api/chat/feedback", { interaction_id: target.interactionId, value });
      setMessages((ms) => ms.map((x, i) => (i === index ? { ...x, rating: value } : x)));
    } catch {
      /* le retour est facultatif : on ignore l'échec */
    }
  }

  return (
    <main dir={lang === "ar" ? "rtl" : "ltr"} className="px-5 pb-28 pt-4 lg:px-8 lg:pb-10">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-100 text-pink-600">
            <MessageSquare size={22} />
          </div>
          <div className="leading-tight">
            <h1 className="font-bold">{tx.title}</h1>
            <p className="text-xs text-gray-500">{tx.subtitle}</p>
          </div>
        </div>
        <LanguageSwitcher />
      </header>

      <div className="mt-3">
        <RoboMascot thinking={loading} />
      </div>

      {consent === null && (
        <div className="mt-6 flex justify-center text-pink-600">
          <Loader2 className="animate-spin" size={22} />
        </div>
      )}

      {consent === false && (
        <section className={`${card} mt-4 border-pink-100 bg-white p-5`}>
          <h2 className="flex items-center gap-2 font-bold">
            <ShieldCheck size={18} className="text-emerald-600" /> {tx.consentTitle}
          </h2>
          <ul className="mt-3 list-disc space-y-2 ps-5 text-sm text-gray-700">
            {tx.consentText.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {consentError && <p className="mt-3 text-sm font-medium text-red-600">{tx.consentError}</p>}
          <Button
            onClick={accept}
            className="mt-4 h-12 w-full rounded-2xl bg-gradient-to-r from-pink-500 to-pink-600"
          >
            {tx.consentBtn}
          </Button>
        </section>
      )}

      {consent === true && (
        <>
          <section className="mt-2 flex flex-col gap-3">
            <div className={`${card} self-start border-pink-100 bg-white p-4 text-sm text-gray-700`}>
              {tx.welcome}
            </div>

            {messages.length === 0 && (
              <div className="flex flex-wrap gap-2">
                {tx.suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="rounded-full border border-pink-300 px-4 py-2 text-start text-sm text-pink-600"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m, i) =>
              m.role === "user" ? (
                <div
                  key={i}
                  dir="auto"
                  className="max-w-[85%] self-end whitespace-pre-wrap rounded-3xl bg-gradient-to-r from-pink-500 to-pink-600 px-4 py-3 text-sm text-white"
                >
                  {m.text}
                </div>
              ) : (
                <div
                  key={i}
                  className={`${card} ${botStyle(m.situation)} max-w-[85%] self-start p-4 text-sm text-gray-800`}
                >
                  <p dir="auto" className="whitespace-pre-wrap">
                    {m.text}
                  </p>

                  {m.sources && m.sources.length > 0 && (
                    <div className="mt-3 border-t border-gray-200 pt-2 text-xs text-gray-600">
                      <p className="font-semibold">{tx.sources}</p>
                      <ul className="mt-1 list-disc ps-4">
                        {m.sources.map((s, j) => {
                          const label = `${s.org ?? s.title}${s.page_label ? ` — ${s.page_label}` : ""}`;
                          return (
                            <li key={j} dir="auto" title={s.title}>
                              {s.url ? (
                                <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                                  {label}
                                </a>
                              ) : (
                                label
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {m.interactionId && (
                    <div className="mt-3 flex items-center gap-2 text-gray-500">
                      <button
                        onClick={() => rate(i, 1)}
                        disabled={Boolean(m.rating)}
                        aria-label={tx.helpful}
                        className={`rounded-full p-1.5 ${m.rating === 1 ? "bg-emerald-100 text-emerald-700" : "hover:bg-gray-100"}`}
                      >
                        <ThumbsUp size={15} />
                      </button>
                      <button
                        onClick={() => rate(i, -1)}
                        disabled={Boolean(m.rating)}
                        aria-label={tx.notHelpful}
                        className={`rounded-full p-1.5 ${m.rating === -1 ? "bg-red-100 text-red-700" : "hover:bg-gray-100"}`}
                      >
                        <ThumbsDown size={15} />
                      </button>
                      {m.rating && <span className="text-xs">{tx.thanks}</span>}
                      <button
                        onClick={() => setReportFor(m.interactionId ?? null)}
                        aria-label={t("report.flagAnswer")}
                        title={t("report.flagAnswer")}
                        className="ms-auto rounded-full p-1.5 hover:bg-gray-100"
                      >
                        <Flag size={15} />
                      </button>
                    </div>
                  )}
                </div>
              )
            )}

            <div ref={endRef} />
          </section>

          {messages.length > 0 && (
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setInput("");
                }}
                disabled={loading}
                className="flex items-center gap-1.5 rounded-full border border-pink-200 px-4 py-1.5 text-xs font-medium text-pink-600 disabled:opacity-50"
              >
                <RotateCcw size={14} /> {tx.newChat}
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="mt-4 flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1000}
              placeholder={tx.placeholder}
              className="h-12 min-w-0 flex-1 rounded-full border border-pink-200 bg-white px-5 text-sm outline-none focus:border-pink-500"
            />
            <Button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label={tx.send}
              className="h-12 w-12 shrink-0 rounded-full bg-gradient-to-r from-pink-500 to-pink-600 p-0"
            >
              <Send size={18} className="rtl:-scale-x-100" />
            </Button>
          </form>
        </>
      )}

      <p className="mt-6 text-center text-sm text-gray-600">{tx.disclaimer}</p>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-gray-500">
        <ShieldCheck size={12} /> RoseCheck
      </p>

      <BottomNav />
      <ReportProblemDialog
        open={reportFor !== null}
        onClose={() => setReportFor(null)}
        category="wrong_answer"
        interactionId={reportFor ?? undefined}
      />
    </main>
  );
}