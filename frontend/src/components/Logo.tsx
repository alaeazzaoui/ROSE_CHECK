// Logo RoseCheck : l'image du ruban rose en forme de cœur (public/logo.png).
export default function Logo({ size = 24, className = "" }: { size?: number; className?: string }) {
  return <img src="/logo.png" width={size} height={size} alt="" className={`object-contain ${className}`} />;
}
