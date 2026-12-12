import { useTranslation } from "react-i18next";

const langs = [
  { code: "fr", label: "FR" },
  { code: "ar", label: "عربي" },
  { code: "en", label: "EN" },
];

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const current = i18n.resolvedLanguage;
  return (
    <div className="flex items-center rounded-full bg-white p-1 text-sm shadow-sm">
      {langs.map(({ code, label }) => (
        <button
          key={code}
          onClick={() => i18n.changeLanguage(code)}
          className={`rounded-full px-3 py-1 font-medium transition ${
            current === code ? "bg-pink-100 text-pink-600" : "text-gray-600"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}