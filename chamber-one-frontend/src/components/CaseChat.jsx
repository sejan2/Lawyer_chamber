
import { useEffect, useRef, useState } from "react";
import { Send, Paperclip } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { chatApi, resolveUploadUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";

const POLL_MS = 5000;

export function CaseChat({ caseId, title, disabled = false }) {
  const { user } = useAuth();

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);

  // Only used for the FIRST load.
  const [loading, setLoading] = useState(false);

  const [sending, setSending] = useState(false);

  const bottomRef = useRef(null);

  /*
   * Load messages.
   *
   * showLoading = true
   *   → Used only when opening/selecting a case.
   *
   * showLoading = false
   *   → Used by polling and after sending.
   *   → Existing messages remain visible.
   */
  async function load(showLoading = false) {
    if (!caseId || disabled) {
      setMessages([]);
      setLoading(false);
      return;
    }

    if (showLoading) {
      setLoading(true);
    }

    try {
      const res = await chatApi.get(caseId);

      setMessages(res.data.messages || []);
    } catch (error) {
      // Keep existing messages if polling fails.
      if (showLoading) {
        setMessages([]);
      }
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }

  /*
   * When a new case is selected:
   *
   * 1. Clear old case messages.
   * 2. Show Loading.
   * 3. Load the new case messages.
   * 4. Start silent polling.
   */
  useEffect(() => {
    if (!caseId || disabled) {
      setMessages([]);
      setText("");
      setFile(null);
      setLoading(false);
      return;
    }

    // Initial load → show Loading.
    load(true);

    // Poll silently → DO NOT show Loading.
    const id = setInterval(() => {
      load(false);
    }, POLL_MS);

    return () => clearInterval(id);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId, disabled]);

  /*
   * Scroll to the newest message.
   */
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      block: "nearest",
    });
  }, [messages.length]);

  /*
   * Send message.
   */
  async function handleSend(e) {
    e.preventDefault();

    if (disabled || !caseId) {
      return;
    }

    if (!text.trim() && !file) {
      return;
    }

    setSending(true);

    try {
      let payload;

      if (file) {
        payload = new FormData();

        if (text.trim()) {
          payload.append(
            "message",
            text.trim()
          );
        }

        payload.append("file", file);
      } else {
        payload = {
          message: text.trim(),
        };
      }

      await chatApi.send(caseId, payload);

      setText("");
      setFile(null);

      // Refresh silently.
      // No Loading message after sending.
      load(false);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[640px] w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">

      {/* =====================================================
          CHAT HEADER
      ====================================================== */}
      <div className="flex shrink-0 items-center border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <p className="truncate font-medium text-text">
            {disabled
              ? "Select a case"
              : title}
          </p>

          {!disabled && (
            <p className="mt-0.5 text-xs text-muted">
              Case conversation
            </p>
          )}
        </div>
      </div>

      {/* =====================================================
          MESSAGE AREA
      ====================================================== */}
      <div className="flex-1 overflow-y-auto px-4 py-4">

        {/* No case selected */}
        {disabled ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-center text-sm text-muted">
              Select a case to view messages.
            </p>
          </div>

        ) : loading ? (
          /* Initial loading ONLY */
          <div className="flex h-full items-center justify-center">
            <p className="text-center text-sm text-muted">
              Loading…
            </p>
          </div>

        ) : messages.length === 0 ? (
          /* No messages */
          <div className="flex h-full items-center justify-center">
            <p className="text-center text-sm text-muted">
              No messages yet.
            </p>
          </div>

        ) : (
          /* Messages */
          <div className="flex flex-col gap-3">
            {messages.map((m) => {
              const mine =
                m.sender_id === user.id;

              return (
                <div
                  key={m.id}
                  className={`flex ${
                    mine
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${
                      mine
                        ? "bg-ink text-paper"
                        : "bg-surface-2 text-text"
                    }`}
                  >
                    {/* Sender name */}
                    {!mine && (
                      <p className="mb-0.5 text-xs font-medium opacity-70">
                        {m.sender_name}
                      </p>
                    )}

                    {/* Message */}
                    {m.message && (
                      <p className="whitespace-pre-line">
                        {m.message}
                      </p>
                    )}

                    {/* Attachment */}
                    {m.file_url && (
                      <a
                        href={resolveUploadUrl(
                          m.file_url
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className={`mt-1 flex items-center gap-1.5 text-xs underline ${
                          mine
                            ? "text-paper/90"
                            : "text-ink"
                        }`}
                      >
                        <Paperclip className="h-3 w-3" />

                        {m.file_name ||
                          "Attachment"}
                      </a>
                    )}
                  </div>
                </div>
              );
            })}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* =====================================================
          MESSAGE INPUT
      ====================================================== */}
      <form
        onSubmit={handleSend}
        className={`flex shrink-0 items-center gap-2 border-t border-border p-3 ${
          disabled
            ? "bg-surface-2/50"
            : "bg-surface"
        }`}
      >

        {/* Attachment */}
        <label
          className={`shrink-0 ${
            disabled
              ? "cursor-not-allowed text-muted-2/40"
              : "cursor-pointer text-muted-2 hover:text-text"
          }`}
        >
          <Paperclip className="h-5 w-5" />

          <input
            type="file"
            className="hidden"
            disabled={
              disabled || sending
            }
            onChange={(e) => {
              setFile(
                e.target.files?.[0] ||
                  null
              );
            }}
          />
        </label>

        {/* Message input */}
        <input
          value={text}
          onChange={(e) =>
            setText(e.target.value)
          }
          disabled={
            disabled || sending
          }
          placeholder={
            disabled
              ? "Select a case to send a message…"
              : file
                ? file.name
                : "Type a message…"
          }
          className={`h-10 flex-1 rounded-full border border-border px-4 text-sm outline-none ${
            disabled
              ? "cursor-not-allowed bg-surface-2 text-muted-2"
              : "bg-surface-2 text-text focus-visible:outline-1 focus-visible:outline-ink"
          }`}
        />

        {/* Send button */}
        <Button
          type="submit"
          size="sm"
          disabled={
            disabled ||
            sending ||
            (!text.trim() && !file)
          }
          className="rounded-full px-3"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}

