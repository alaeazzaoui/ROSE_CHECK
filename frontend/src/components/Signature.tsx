import { useTranslation } from "react-i18next";

// Mention d'autrice affichée en bas des pages publiques, de l'accueil et du profil.
export default function Signature({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <p className={`text-center text-[11px] text-gray-400 ${className}`}>
      © {new Date().getFullYear()} {t("credit")}
    </p>
  );
}
