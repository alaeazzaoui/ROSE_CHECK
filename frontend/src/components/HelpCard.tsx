import { useTranslation } from "react-i18next";
import { Headset, PhoneCall } from "lucide-react";

export default function HelpCard() {
  const { t } = useTranslation();

  return (
    <section className="mt-5 overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-md shadow-emerald-100">
      <div className="h-2 bg-gradient-to-r from-emerald-400 to-emerald-600" />

      <div className="p-5 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <Headset size={26} />
        </div>

        <h3 className="mt-3 text-lg font-bold leading-snug">{t("centres.helpTitle")}</h3>
        <p className="mt-2 text-sm text-gray-600">{t("centres.helpText")}</p>

        <div className="mt-4 rounded-2xl bg-emerald-50/70 px-4 py-4">
          <p className="text-xs font-semibold uppercase text-gray-500">{t("centres.hotline")}</p>
          <bdi className="mt-1 block text-2xl font-bold text-emerald-600">0800 00 24 24</bdi>
        </div>

        <a
          href="tel:0800002424"
          className="mt-4 flex h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-sm font-semibold text-white shadow-lg shadow-emerald-200"
        >
          <PhoneCall size={16} /> {t("centres.call")}
        </a>

        <p className="mt-3 text-xs italic text-gray-500">{t("centres.hours")}</p>
      </div>
    </section>
  );
}