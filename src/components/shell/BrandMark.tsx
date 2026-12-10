import Image from "next/image";

/** App logo, rendered from assets/logo-tile.png. Decorative beside the name. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <Image
      src="/icons/icon-192.png"
      alt=""
      width={192}
      height={192}
      priority
      className={className}
    />
  );
}
