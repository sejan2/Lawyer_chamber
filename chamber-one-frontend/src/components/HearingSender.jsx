import { useEffect, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { hearingsApi } from "@/lib/api";
import { HEARING_TYPES, fieldClass, formatDate, hearingTypeShort, hearingTypeBn } from "@/lib/caseFormat";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DateTile } from "@/components/ui/kit";
import { cn } from "@/lib/utils";

const outcomeLabel = (v) => (v || "pending").replace(/_/g, " ");

// Advocate-only. Sends a hearing date to the client on its own — separate from
// the dates attached to plan stages. The client gets a notification right away.
export function HearingSender({ caseId, clientName }) {
  const [type, setType] = useState("argument");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [hearings, setHearings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function load() {
    return hearingsApi
      .forCase(caseId)
      .then((res) => setHearings(res.data.hearings || []))
      .catch(() => {});
  }

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  async function handleSend(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!date) return setError("Choose a hearing date.");

    setSending(true);
    try {
      await hearingsApi.create(caseId, {
        hearing_type: type,
        scheduled_date: date,
        court_note: note.trim() || undefined,
      });
      setDate("");
      setNote("");
      setSuccess(`Hearing date sent to ${clientName || "the client"}.`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't send the hearing date.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[640px] w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
      <div className="flex shrink-0 items-center gap-3.5 border-b border-border px-5 py-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-paper">
          <CalendarPlus className="h-5 w-5" strokeWidth={1.7} />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-text">Send a hearing date</p>
          <p className="mt-0.5 text-xs text-muted">
            {clientName || "The client"} gets a notification straight away.
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-paper/50 px-5 py-5">
        <form onSubmit={handleSend} className="space-y-4 rounded-xl border border-border bg-surface p-4 shadow-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Hearing type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                aria-label="Hearing type"
                className={cn(fieldClass, "w-full")}
              >
                {HEARING_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Date</label>
              <input
                type="date"
                aria-label="Hearing date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={cn(fieldClass, "w-full")}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Note (optional)</label>
            <Textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Anything the client should bring or know…"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
          )}
          {success && (
            <p className="rounded-lg border border-advocate/30 bg-advocate/10 px-3 py-2 text-sm text-[#23794b]">
              {success}
            </p>
          )}

          <Button type="submit" className="w-full gap-2" disabled={sending}>
            <CalendarPlus className="h-4 w-4" />
            {sending ? "Sending…" : "Send hearing date"}
          </Button>
        </form>

        <p className="mb-3 mt-7 text-xs font-semibold uppercase tracking-wider text-muted">Hearings on this case</p>
        <div className="flex flex-col gap-2.5">
          {loading ? (
            <p className="text-sm text-muted">Loading…</p>
          ) : hearings.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
              No hearing dates yet.
            </p>
          ) : (
            hearings.map((h) => (
              <div key={h.id} className="flex items-center gap-3.5 rounded-xl border border-border bg-surface px-3.5 py-3">
                <DateTile value={h.scheduled_date} soft className="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-text">
                    #{h.hearing_number} · {hearingTypeShort(h.hearing_type)}
                    {hearingTypeBn(h.hearing_type) && (
                      <span className="ml-1.5 font-normal text-muted-2">{hearingTypeBn(h.hearing_type)}</span>
                    )}
                  </p>
                  <p className="text-xs text-muted">{formatDate(h.scheduled_date)}</p>
                </div>
                <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted">
                  {outcomeLabel(h.outcome)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
