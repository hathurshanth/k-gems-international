import Image from "next/image";
export default function BrandMark() {
  return (
    <a className="brand" href="/#home" aria-label="K Gems International home">
      <Image
        src="/brand/k-gems-badge.webp"
        width={64}
        height={64}
        alt=""
        loading="eager"
      />
      <span>
        K Gems<small>International</small>
      </span>
    </a>
  );
}
