import Link from "next/link";
import Aurora from "@/components/Aurora";

export default function NotFound() {
  return (
    <>
      <Aurora />
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="glass-strong max-w-sm rounded-3xl p-8 text-center">
          <h1 className="text-xl font-bold text-ink">Not found</h1>
          <p className="mt-2 text-sm text-ink-2">That page or tool doesn’t exist.</p>
          <Link href="/dashboard" className="btn-primary mt-6">Back to dashboard</Link>
        </div>
      </main>
    </>
  );
}
