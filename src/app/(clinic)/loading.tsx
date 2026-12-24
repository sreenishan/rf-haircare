export default function Loading() {
  return (
    <div data-soft aria-busy="true" aria-label="Loading" className="space-y-[18px]">
      <div className="h-[38px] w-[260px] rounded-[10px] bg-[#dfe8e5]" />
      <div className="h-[120px] rounded-[18px] border border-[#dbe5e2] bg-[#fff]" />
      <div className="h-[320px] rounded-[18px] border border-[#dbe5e2] bg-[#fff]" />
    </div>
  );
}
