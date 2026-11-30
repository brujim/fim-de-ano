import { initials } from "@/lib/utils";

const PALETTE = ["#b4232c", "#1f6f4a", "#c9971c", "#3b5b9a", "#8a3f8f", "#2f7f86"];

export function Avatar({
  user,
  size = 40,
}: {
  user: { name: string; image?: string | null; id?: string };
  size?: number;
}) {
  if (user.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.image}
        alt={user.name}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  const key = user.id ?? user.name;
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: PALETTE[h % PALETTE.length], fontSize: size * 0.38 }}
    >
      {initials(user.name) || "?"}
    </span>
  );
}
