import type { Status } from "@/lib/api";

export default function StatusBadge({ status, label }: { status: Status; label: string }) {
  return (
    <span className="badge" data-s={status}>
      <i aria-hidden />
      {label}
    </span>
  );
}
