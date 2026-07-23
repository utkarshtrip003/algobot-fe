"use client";
import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Send } from "lucide-react";

export function FeedbackModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const msg = text.trim();
    if (!msg) return;
    setBusy(true);
    try {
      await api.submitFeedback(msg);
      toast.success("Thanks — feedback sent!");
      setText("");
      onClose();
    } catch (e: any) {
      toast.error(e.message ?? "Failed to send feedback");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Feedback or suggestion">
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder="What's working, what's broken, or what you'd like to see…"
        className="w-full bg-surface-2 border border-border rounded-lg px-3 py-2 text-sm text-gray-200 placeholder:text-text-muted resize-none focus:outline-none focus:ring-1 focus:ring-accent"
      />
      <div className="flex justify-end gap-2 mt-4">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} disabled={busy || !text.trim()}>
          <Send size={14} /> {busy ? "Sending…" : "Submit"}
        </Button>
      </div>
    </Modal>
  );
}
