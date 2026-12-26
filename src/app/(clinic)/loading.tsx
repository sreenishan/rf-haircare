export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-[16px]">
      <div className="h-[34px] w-[260px] rounded-[8px] bg-line/60" />
      <div className="h-[120px] rounded-[12px] border border-line bg-white" />
      <div className="h-[320px] rounded-[12px] border border-line bg-white" />
    </div>
  );
}
