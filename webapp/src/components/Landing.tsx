interface Props {
  busy: boolean;
  error: string | null;
  onTry: () => void;
}

export function Landing({ busy, error, onTry }: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-10 px-6">
      <div className="flex flex-col gap-4">
        <h1 className="text-[2.75rem] leading-[1.05] font-bold tracking-tight text-balance">
          Fell behind on your goal?
        </h1>
        <p className="text-xl leading-snug text-stone-600">This agent rebuilds your week, and you just tap approve.</p>
      </div>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onTry}
          disabled={busy}
          className="w-full rounded-2xl bg-primary py-5 text-xl font-semibold text-white shadow-lg active:scale-[0.98] disabled:opacity-60"
        >
          {busy ? "Setting up your week..." : "Try it"}
        </button>
        <p className="text-center text-sm text-stone-600">No sign-up needed.</p>
      </div>
      {error && (
        <p role="alert" className="-mt-4 text-center font-medium text-missed">
          {error}
        </p>
      )}
    </main>
  );
}
