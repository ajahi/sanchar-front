const Bar = ({ className }: { className: string }) => <div className={`skeleton ${className}`} />;
const PAGE = 'mx-auto max-w-[1280px] space-y-6 px-4 pt-8 lg:px-8';

export const Rows = () => (
  <div role="status" aria-label="Loading" className="card divide-y">
    {[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex items-center gap-4 p-4"><Bar className="size-10 !rounded-full" /><div className="flex-1 space-y-2"><Bar className="h-3.5 w-1/3" /><Bar className="h-3 w-2/3" /></div><Bar className="h-6 w-16" /></div>)}
  </div>
);

export const Cards = ({ n = 4 }: { n?: number }) => (
  <div role="status" aria-label="Loading" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {Array.from({ length: n }, (_, i) => <div key={i} className="card space-y-3 p-5"><Bar className="h-3 w-20" /><Bar className="h-7 w-14" /><Bar className="h-3 w-24" /></div>)}
  </div>
);

export const PageLoading = () => (
  <div className={PAGE}><div className="space-y-2.5"><Bar className="h-10 w-52" /><Bar className="h-4 w-72 max-w-full" /></div><Rows /></div>
);

export const ListLoading = () => (
  <div role="status" aria-label="Loading conversations" className="space-y-4 p-5">
    {[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex gap-3"><Bar className="size-10 shrink-0 !rounded-full" /><div className="flex-1 space-y-2"><Bar className="h-3.5 w-1/2" /><Bar className="h-3 w-full" /></div></div>)}
  </div>
);

export const MessagesLoading = () => (
  <div role="status" aria-label="Loading messages" className="flex flex-col gap-4"><Bar className="h-11 w-3/5" /><Bar className="h-11 w-1/2 self-end" /><Bar className="h-11 w-2/5" /></div>
);

/** Title with two small controls, then one long document beside the shop images. */
export const ShopLoading = () => (
  <div role="status" aria-label="Loading" className={PAGE}>
    <div className="flex flex-wrap justify-between gap-4"><Bar className="h-10 w-52" /><div className="flex gap-2"><Bar className="h-11 w-32" /><Bar className="h-11 w-32" /></div></div>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="card space-y-8 p-6">{[0, 1, 2].map((i) => <div key={i} className="space-y-3"><Bar className="h-5 w-40" /><Bar className="h-4 w-full" /><Bar className="h-4 w-2/3" /></div>)}</div>
      <div className="card grid grid-cols-3 gap-2 p-4">{Array.from({ length: 9 }, (_, i) => <Bar key={i} className="h-36" />)}</div>
    </div>
  </div>
);
