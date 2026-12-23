import Aurora from "@/components/Aurora";


export default function Loading() {
  return (
    <>
      <Aurora />
      <div className="mx-auto mt-4 h-[58px] w-[min(1180px,calc(100%-2rem))] animate-pulse rounded-2xl glass-panel" />
      <div className="mx-auto grid w-[min(1180px,calc(100%-2rem))] gap-5 pt-12 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="glass-panel h-[188px] animate-pulse rounded-3xl" />
        ))}
      </div>
    </>
  );
}
