/** Title on the left, one line of guidance on the right. */
export function SectionIntro({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-12 grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-end">
      <h2 className="font-display text-title">{title}</h2>
      <p className="max-w-copy text-lead">{children}</p>
    </div>
  );
}
