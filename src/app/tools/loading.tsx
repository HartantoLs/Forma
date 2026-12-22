import Aurora from "@/components/Aurora";

export default function Loading() {
  return (
    <>
      <Aurora />
      <div className="mx-auto mt-4 h-[58px] w-[min(1280px,calc(100%-2rem))] animate-pulse rounded-2xl glass-panel" />
      <div className="mx-auto grid w-[min(1280px,calc(100%-2rem))] gap-6 pt-8 lg:grid-cols-[380px_1fr]">
        <div className="glass-panel h-[560px] animate-pulse rounded-3xl" />
        <div className="glass-panel h-[620px] animate-pulse rounded-3xl" />
      </div>
    </>
  );
}
