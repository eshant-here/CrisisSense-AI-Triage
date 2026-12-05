import Link from "next/link";
import { Card } from "@/components/ui";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="max-w-md text-center">
        <h1 className="text-2xl font-bold" style={{ color: "var(--color-text)" }}>
          Page Not Found
        </h1>
        <p className="mt-2 text-sm" style={{ color: "var(--color-text-muted)" }}>
          The requested CrisisSense view does not exist.
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex h-10 items-center justify-center rounded-[var(--radius-md)] px-4 text-sm font-semibold"
          style={{ backgroundColor: "var(--color-primary)", color: "#F8FAFC" }}
        >
          Return to Command Queue
        </Link>
      </Card>
    </div>
  );
}
