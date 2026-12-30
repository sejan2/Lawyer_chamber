import { useEffect, useRef, useState } from "react";
import { Paperclip, Send, X, FileText } from "lucide-react";
import { stageUpdatesApi, resolveUploadUrl } from "@/lib/api";
import {
  ALLOWED_UPLOAD_EXT,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_FILES,
  formatDateTime,
  formatFileSize,
} from "@/lib/caseFormat";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const POLL_MS = 10000;

// The conversation + files for one stage of a case plan.
//   viewerRole "user"     → the client sends their advocate updates / documents
//   viewerRole "advocate" → the advocate answers or asks for documents
//   viewerRole "admin"    → read-only
// The server decides whether posting is allowed (`can_post`): it's off once the case is closed.
export function StageThread({ stageId, viewerRole, onCount }) {
  const [updates, setUpdates] = useState([]);
  const [canPost, setCanPost] = useState(false);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef(null);
  const bottom = useRef(null);
  const lastCount = useRef(0);

  useEffect(() => {
    let cancelled = false;

    function load(first) {
      stageUpdatesApi
        .list(stageId)
        .then((res) => {
          if (cancelled) return;
          setUpdates(res.data.updates || []);
          setCanPost(!!res.data.can_post);
          onCount?.(res.data.updates?.length ?? 0);
        })
        .catch((err) => {
          if (!cancelled && first) setError(err.response?.data?.message || "Couldn't load updates.");
        })
        .finally(() => {
          if (!cancelled && first) setLoading(false);
        });
    }

    load(true);
    const id = setInterval(() => load(false), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageId]);

  // Scroll to the newest message only when one actually arrives.
  useEffect(() => {
    if (updates.length > lastCount.current) bottom.current?.scrollIntoView?.({ block: "nearest" });
    lastCount.current = updates.length;
  }, [updates.length]);

  function handlePick(e) {
    const picked = Array.from(e.target.files || []);
    e.target.value = ""; // allow picking the same file again later
    if (picked.length === 0) return;
    setError("");

    const next = [...files];
    for (const file of picked) {
      const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
      if (!ALLOWED_UPLOAD_EXT.includes(ext)) {
        return setError(`"${file.name}" isn't allowed. Use jpg, png, pdf, doc or docx.`);
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return setError(`"${file.name}" is larger than 10 MB.`);
      }
      next.push(file);
    }
    if (next.length > MAX_UPLOAD_FILES) return setError(`You can attach up to ${MAX_UPLOAD_FILES} files at a time.`);
    setFiles(next);
  }

  async function handleSend() {
    const message = text.trim();
    if (!message && files.length === 0) return setError("Write a message or attach a file.");

    setSending(true);
    setError("");
    try {
      const res = await stageUpdatesApi.send(stageId, { message, files });
      setUpdates((current) => {
        const next = [...current, res.data.update];
        onCount?.(next.length);
        return next;
      });
      setText("");
      setFiles([]);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't send. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const placeholder =
    viewerRole === "user"
      ? "Message your advocate, or attach documents for this stage…"
      : "Reply to the client, or ask for a document…";

  return (
    <div className="mt-3 rounded-xl border border-border bg-surface-2/40 p-3">
      <div className="flex max-h-72 flex-col gap-2.5 overflow-y-auto pr-1">
        {loading ? (
          <p className="py-3 text-center text-xs text-muted">Loading…</p>
        ) : updates.length === 0 ? (
          <p className="py-3 text-center text-xs text-muted">
            {viewerRole === "user"
              ? "Nothing sent yet. Share documents or progress for this stage with your advocate."
              : "No updates from the client on this stage yet."}
          </p>
        ) : (
          updates.map((u) => {
            const mine = u.sender_role === viewerRole;
            return (
              <div key={u.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm ${
                    mine ? "rounded-br-md bg-ink text-paper" : "rounded-bl-md bg-surface text-text ring-1 ring-border"
                  }`}
                >
                  {u.message && <p className="whitespace-pre-line leading-relaxed">{u.message}</p>}
                  {u.files?.length > 0 && (
                    <div className={`flex flex-col gap-1.5 ${u.message ? "mt-2" : ""}`}>
                      {u.files.map((f) => (
                        <a
                          key={f.url}
                          href={resolveUploadUrl(f.url)}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 rounded-lg bg-paper px-2.5 py-1.5 text-xs text-text ring-1 ring-border hover:bg-surface-2"
                        >
                          <FileText className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={1.75} />
                          <span className="min-w-0 flex-1 truncate">{f.name}</span>
                          <span className="shrink-0 text-muted-2">{formatFileSize(f.size)}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
                <span className="mt-1 px-1 text-[10px] text-muted-2">
                  {mine ? "You" : u.sender_name} · {formatDateTime(u.created_at)}
                </span>
              </div>
            );
          })
        )}
        <div ref={bottom} />
      </div>

      {canPost && (
        <div className="mt-3 border-t border-border pt-3">
          <Textarea
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={placeholder}
            maxLength={2000}
          />

          {files.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {files.map((f, i) => (
                <span
                  key={`${f.name}-${i}`}
                  className="flex items-center gap-1.5 rounded-full bg-paper py-1 pl-3 pr-1.5 text-xs text-text ring-1 ring-border"
                >
                  <span className="max-w-[160px] truncate">{f.name}</span>
                  <span className="text-muted-2">{formatFileSize(f.size)}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => setFiles((current) => current.filter((_, idx) => idx !== i))}
                    className="flex h-5 w-5 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-text"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {error && (
            <p className="mt-2 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-xs text-admin">{error}</p>
          )}

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div>
              <input
                ref={fileInput}
                type="file"
                multiple
                accept={ALLOWED_UPLOAD_EXT.join(",")}
                onChange={handlePick}
                className="hidden"
                aria-label="Attach files"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5"
                disabled={sending || files.length >= MAX_UPLOAD_FILES}
                onClick={() => fileInput.current?.click()}
              >
                <Paperclip className="h-4 w-4" strokeWidth={1.75} />
                Attach file
              </Button>
            </div>
            <Button type="button" size="sm" className="gap-1.5" disabled={sending} onClick={handleSend}>
              <Send className="h-4 w-4" />
              {sending ? "Sending…" : "Send"}
            </Button>
          </div>
          <p className="mt-2 text-[10px] text-muted-2">jpg, png, pdf, doc or docx · up to 5 files · 10 MB each</p>
        </div>
      )}

      {!canPost && error && (
        <p className="mt-2 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-xs text-admin">{error}</p>
      )}
      {!canPost && !loading && viewerRole !== "admin" && !error && (
        <p className="mt-3 border-t border-border pt-3 text-center text-[11px] text-muted-2">
          This case is closed, so no new updates can be added.
        </p>
      )}
    </div>
  );
}
