"use client";
import { useEffect, useState } from "react";
import { Check, NotebookPen, Pencil } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function DayNote({ day }: { day: number }) {
  const [saved, setSaved] = useState<string | null>(null); // bazadagi qayd
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("challenge_days")
      .select("journal_note")
      .eq("day_number", day)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) return setError("Qayd yuklanmadi. Sahifani yangilang.");
        setSaved(data?.journal_note ?? "");
      });
  }, [day]);

  const edit = () => {
    setDraft(saved ?? "");
    setOpen(true);
  };

  const save = async () => {
    setBusy(true);
    const text = draft.trim();
    const { error } = await supabase.from("challenge_days").update({ journal_note: text }).eq("day_number", day);
    setBusy(false);
    if (error) return setError("Qayd saqlanmadi. Qayta urinib ko‘ring.");
    setError("");
    setSaved(text);
    setOpen(false);
  };

  return (
    <section className="card p-6">
      <div className="flex items-center gap-2">
        <NotebookPen className="h-5 w-5 text-brand" />
        <h2 className="text-lg font-semibold">{day}-kun qaydi</h2>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-brand">{error}</p>}

      {open ? (
        <div className="mt-3 flex items-start gap-3">
          <textarea
            autoFocus
            rows={3}
            aria-label={`${day}-kun qaydi`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Bugungi asosiy xulosa yoki reja..."
            className="flex-1 rounded-md border-2 border-ink bg-bg px-4 py-3 text-base focus:border-brand focus:outline-none"
          />
          <button type="button" onClick={save} disabled={busy} aria-label="Qaydni saqlash" title="Saqlash" className="btn-primary cursor-pointer disabled:opacity-50">
            <Check className="h-5 w-5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={edit}
          disabled={saved === null}
          className="mt-3 flex w-full cursor-pointer items-start justify-between gap-3 border-l-4 border-brand bg-brand/5 px-4 py-3 text-left hover:bg-brand/10"
        >
          <span className={`whitespace-pre-wrap text-base ${saved ? "text-ink" : "text-muted"}`}>
            {saved === null ? "Yuklanmoqda..." : saved || "Qayd qo‘shish uchun bosing"}
          </span>
          <Pencil className="mt-1 h-4 w-4 shrink-0 text-muted" />
        </button>
      )}
    </section>
  );
}