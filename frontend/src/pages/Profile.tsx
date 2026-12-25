import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ReportProblemLink } from "@/components/ReportProblem";
import {
  ArrowLeft, BookOpen, Camera, ClipboardCheck, Download, Lock, LogOut, Mail, Trash2, UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import BottomNav from "@/components/BottomNav";
import Signature from "@/components/Signature";
import AdminUsers from "@/components/AdminUsers";
import { api } from "@/lib/api";

type Me = { email: string; first_name: string | null; language: string; age_band: string | null; avatar: string | null; is_admin?: boolean };
type Exam = { id: string; exam_date: string; has_change: boolean };
type Message = { ok: boolean; text: string } | null;

const ages = ["lt45", "45_49", "50_54", "55plus"];

const languages = [
  { value: "fr", label: "Français" },
  { value: "ar", label: "العربية" },
  { value: "en", label: "English" },
];

const card = "mt-5 rounded-3xl border border-pink-100 bg-white p-5 shadow-md shadow-pink-100 lg:mt-0";
const field =
  "mt-2 h-12 w-full rounded-2xl border border-pink-200 bg-white px-4 text-sm outline-none focus:border-pink-400";
const mainButton = "mt-4 h-12 w-full rounded-2xl bg-gradient-to-r from-pink-500 to-pink-600";

const feedback = (m: Message) =>
  m && (
    <p className={`mt-3 text-center text-sm font-medium ${m.ok ? "text-emerald-700" : "text-red-600"}`}>
      {m.text}
    </p>
  );

function resizeImage(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Image non lisible"));
      ctx.drawImage(
        img,
        (img.width - side) / 2,
        (img.height - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size
      );
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image non lisible"));
    };
    img.src = url;
  });
}

export default function Profile() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [firstName, setFirstName] = useState("");
  const [age, setAge] = useState("50_54");
  const [language, setLanguage] = useState("fr");
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [infoMsg, setInfoMsg] = useState<Message>(null);
  const [pwMsg, setPwMsg] = useState<Message>(null);
  const [photoMsg, setPhotoMsg] = useState<Message>(null);
  const [exportMsg, setExportMsg] = useState<Message>(null);
  const [exporting, setExporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePw, setDeletePw] = useState("");
  const [deleteMsg, setDeleteMsg] = useState<Message>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.all([api<Me>("/api/auth/me"), api<Exam[]>("/api/exams")])
      .then(([user, list]) => {
        setMe(user);
        setExams(list);
        setFirstName(user.first_name ?? "");
        setAge(user.age_band ?? "50_54");
        setLanguage(user.language);
      })
      .catch(() => navigate("/login"));
  }, [navigate]);

  const saveAvatar = async (avatar: string | null) => {
    setPhotoMsg(null);
    try {
      await api("/api/auth/avatar", { avatar });
      setMe((m) => (m ? { ...m, avatar } : m));
      setPhotoMsg({ ok: true, text: avatar ? t("profile.photoSaved") : t("profile.photoRemoved") });
    } catch (e) {
      setPhotoMsg({ ok: false, text: (e as Error).message });
    }
  };

  const onPickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoMsg({ ok: false, text: t("profile.chooseImage") });
      return;
    }
    try {
      await saveAvatar(await resizeImage(file));
    } catch {
      setPhotoMsg({ ok: false, text: t("profile.photoUnreadable") });
    }
  };

  const saveInfo = async () => {
    setInfoMsg(null);
    try {
      await api("/api/auth/me", { age_band: age, language, first_name: firstName.trim() || null });
      await i18n.changeLanguage(language);
      setInfoMsg({ ok: true, text: t("profile.infoSaved") });
    } catch (e) {
      setInfoMsg({ ok: false, text: (e as Error).message });
    }
  };

  const savePassword = async () => {
    setPwMsg(null);
    try {
      await api("/api/auth/password", { current_password: currentPw, new_password: newPw });
      setCurrentPw("");
      setNewPw("");
      setPwMsg({ ok: true, text: t("profile.passwordChanged") });
    } catch (e) {
      setPwMsg({ ok: false, text: (e as Error).message });
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    navigate("/login");
  };

  const exportData = async () => {
    setExportMsg(null);
    setExporting(true);
    try {
      const data = await api("/api/auth/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `rosecheck-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setExportMsg({ ok: true, text: t("profile.exportDone") });
    } catch (e) {
      setExportMsg({ ok: false, text: (e as Error).message });
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async () => {
    setDeleteMsg(null);
    setDeleting(true);
    try {
      await api("/api/auth/delete", { password: deletePw });
      localStorage.removeItem("token");
      sessionStorage.removeItem("token");
      navigate("/login?deleted=1");
    } catch (e) {
      setDeleteMsg({ ok: false, text: (e as Error).message });
      setDeleting(false);
    }
  };

  if (!me) return null;

  return (
    <main className="px-5 pb-28 pt-4 lg:px-8 lg:pb-10">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/tableau-de-bord")}
            aria-label={t("profile.back")}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-100 text-pink-600"
          >
            <ArrowLeft size={20} className="rtl:rotate-180" />
          </button>
          <h1 className="text-xl font-bold lg:text-2xl">{t("profile.title")}</h1>
        </div>
        <LanguageSwitcher />
      </header>

      <div className="mt-6 text-center">
        <div className="relative mx-auto h-24 w-24">
          {me.avatar ? (
            <img
              src={me.avatar}
              alt={t("profile.photoAlt")}
              className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-lg shadow-pink-200"
            />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-pink-600 text-4xl font-bold uppercase text-white shadow-lg shadow-pink-200">
              {me.email[0]}
            </div>
          )}
          <button
            onClick={() => fileRef.current?.click()}
            aria-label={t("profile.changePhoto")}
            className="absolute -bottom-1 -end-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-pink-600 text-white shadow"
          >
            <Camera size={16} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={onPickPhoto}
            className="hidden"
          />
        </div>

        {me.avatar && (
          <button
            onClick={() => saveAvatar(null)}
            className="mx-auto mt-3 flex items-center gap-1 text-xs font-medium text-gray-500"
          >
            <Trash2 size={12} /> {t("profile.removePhoto")}
          </button>
        )}
        {feedback(photoMsg)}

        <p className="mt-3 flex items-center justify-center gap-2 break-all text-sm text-gray-600">
          <Mail size={16} className="shrink-0 text-pink-500" /> {me.email}
        </p>
      </div>

      <div className="lg:mt-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
        <section className={card}>
          <h2 className="flex items-center gap-2 font-bold">
            <UserRound size={18} className="text-pink-500" /> {t("profile.infoTitle")}
          </h2>
          <label htmlFor="profile-first-name" className="mt-4 block text-sm font-medium">{t("auth.firstName")}</label>
          <input
            id="profile-first-name"
            type="text"
            autoComplete="given-name"
            maxLength={50}
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder={t("auth.firstNamePlaceholder")}
            className={field}
          />
          <label className="mt-4 block text-sm font-medium">{t("profile.ageLabel")}</label>
          <select value={age} onChange={(e) => setAge(e.target.value)} className={field}>
            {ages.map((a) => (
              <option key={a} value={a}>{t(`profile.ages.${a}`)}</option>
            ))}
          </select>
          <label className="mt-4 block text-sm font-medium">{t("profile.languageLabel")}</label>
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className={field}>
            {languages.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
          <Button onClick={saveInfo} className={mainButton}>{t("profile.save")}</Button>
          {feedback(infoMsg)}
        </section>

        <section className={card}>
          <h2 className="flex items-center gap-2 font-bold">
            <Lock size={18} className="text-pink-500" /> {t("profile.passwordTitle")}
          </h2>
          <input
            type="password"
            value={currentPw}
            onChange={(e) => setCurrentPw(e.target.value)}
            placeholder={t("profile.currentPassword")}
            autoComplete="current-password"
            className={field}
          />
          <input
            type="password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            placeholder={t("profile.newPassword")}
            autoComplete="new-password"
            className={field}
          />
          <Button onClick={savePassword} className={mainButton}>{t("profile.changePassword")}</Button>
          {feedback(pwMsg)}
        </section>

        <section className={`${card} lg:col-span-2`}>
          <h2 className="flex items-center gap-2 font-bold">
            <ClipboardCheck size={18} className="text-pink-500" /> {t("profile.examsTitle", { count: exams.length })}
          </h2>
          {exams.length === 0 && <p className="mt-3 text-sm text-gray-500">{t("profile.noExams")}</p>}
          <ul className="mt-3 space-y-2">
            {exams.slice(0, 5).map((x) => (
              <li key={x.id} className="flex justify-between rounded-2xl bg-pink-50/60 px-4 py-3 text-sm">
                <span>{new Date(`${x.exam_date}T00:00:00`).toLocaleDateString(i18n.language)}</span>
                <span className={x.has_change ? "font-semibold text-amber-700" : "text-emerald-700"}>
                  {x.has_change ? t("profile.signNoted") : t("profile.nothingToReport")}
                </span>
              </li>
            ))}
          </ul>
          <button
            onClick={() => navigate("/journal")}
            className="mt-3 flex items-center gap-1 text-sm font-semibold text-pink-600"
          >
            <BookOpen size={16} /> {t("profile.openJournal")}
          </button>
        </section>
      </div>

      <button
        onClick={logout}
        className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-pink-200 bg-white text-sm font-semibold text-pink-600"
      >
        <LogOut size={16} /> {t("profile.logout")}
      </button>

      <ReportProblemLink className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-medium text-gray-600 hover:bg-pink-50 hover:text-pink-700" />

      {me?.is_admin && <AdminUsers />}

      <section className="mt-5 rounded-3xl border border-pink-100 bg-white p-5 shadow-md shadow-pink-100">
        <h2 className="flex items-center gap-2 font-bold">
          <Download size={18} className="text-pink-500" /> {t("profile.dataTitle")}
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          {t("profile.dataText")}
        </p>
        <Button onClick={exportData} disabled={exporting} className={mainButton}>
          {t("profile.dataButton")}
        </Button>
        {feedback(exportMsg)}
      </section>

      <section className="mt-5 rounded-3xl border border-red-200 bg-white p-5">
        <h2 className="flex items-center gap-2 font-bold text-red-700">
          <Trash2 size={18} /> {t("profile.deleteTitle")}
        </h2>
        {!confirmDelete ? (
          <>
            <p className="mt-2 text-sm text-gray-600">
              {t("profile.deleteIntro")}
            </p>
            <button
              onClick={() => setConfirmDelete(true)}
              className="mt-4 h-12 w-full rounded-2xl border border-red-300 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              {t("profile.deleteTitle")}
            </button>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-gray-700">{t("profile.deleteListIntro")}</p>
            <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-gray-600">
              {(t("profile.deleteList", { returnObjects: true }) as string[]).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <input
              type="password"
              value={deletePw}
              onChange={(e) => setDeletePw(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && deletePw && deleteAccount()}
              placeholder={t("profile.deletePassword")}
              autoComplete="current-password"
              className={field}
            />
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                onClick={() => {
                  setConfirmDelete(false);
                  setDeletePw("");
                  setDeleteMsg(null);
                }}
                className="h-12 rounded-2xl border border-gray-200 text-sm font-semibold text-gray-700"
              >
                {t("profile.cancel")}
              </button>
              <button
                onClick={deleteAccount}
                disabled={!deletePw || deleting}
                className="h-12 rounded-2xl bg-red-600 text-sm font-semibold text-white disabled:opacity-50"
              >
                {t("profile.deleteConfirm")}
              </button>
            </div>
            {feedback(deleteMsg)}
          </>
        )}
      </section>

      <Signature className="mt-6" />
      <BottomNav />
    </main>
  );
}