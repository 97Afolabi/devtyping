"use client";
import { useEffect, useRef, useState } from "react";
import {
  patchWithAuth,
  postWithAuth,
} from "../../lib/data/firebase/auth/request";
import ValidationError from "../editor/ValidationError";

export interface EditableTopic {
  slug: string;
  title: string;
  summary?: string;
  description?: string;
}

const FIELD_CLASS =
  "appearance-none border border-gray-400 rounded-sm w-full py-2 px-3 text-gray-700 leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

// topic is null when the admin adds a new topic.
export default function TopicDialog({
  open,
  topic,
  onClose,
  onSaved,
}: {
  open: boolean;
  topic: EditableTopic | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      setTitle(topic?.title ?? "");
      setSummary(topic?.summary ?? "");
      setDescription(topic?.description ?? "");
      setErrors([]);
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, topic]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const newErrors: string[] = [];
    if (!title.trim()) newErrors.push("Title is required");
    if (!summary.trim()) newErrors.push("Summary is required");
    if (!description.trim()) newErrors.push("Description is required");
    if (newErrors.length > 0) {
      setErrors(newErrors);
      return;
    }

    setSaving(true);
    try {
      const payload = { title, summary, description };
      const response = topic
        ? await patchWithAuth(`/api/topics/${topic.slug}`, payload)
        : await postWithAuth("/api/topics", payload);

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setErrors([data.error ?? "Unable to save topic"]);
        return;
      }
      onSaved(topic ? "Topic updated" : "Topic added");
    } catch (error) {
      setErrors([error instanceof Error ? error.message : "Unable to save"]);
    } finally {
      setSaving(false);
    }
  };

  const heading = topic ? "Edit topic" : "Add topic";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="topic-dialog-title"
      onClose={onClose}
      className="m-auto w-full max-w-lg rounded-sm p-5 backdrop:bg-black/50"
    >
      <form onSubmit={handleSubmit}>
        <h2 id="topic-dialog-title" className="text-lg font-bold mb-4">
          {heading}
        </h2>
        {errors.length > 0 && <ValidationError errors={errors} />}

        <div className="mb-4">
          <label
            htmlFor="topic-title"
            className="block text-gray-700 text-sm font-bold mb-2"
          >
            Title
          </label>
          <input
            id="topic-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={FIELD_CLASS}
            placeholder="Enter title"
            required
          />
          {topic && (
            <p className="text-xs text-gray-600 mt-1">
              The title changes. The page address stays /{topic.slug}.
            </p>
          )}
        </div>

        <div className="mb-4">
          <label
            htmlFor="topic-summary"
            className="block text-gray-700 text-sm font-bold mb-2"
          >
            Summary
          </label>
          <textarea
            id="topic-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className={FIELD_CLASS}
            placeholder="Enter summary"
            rows={4}
            required
          />
        </div>

        <div className="mb-4">
          <label
            htmlFor="topic-description"
            className="block text-gray-700 text-sm font-bold mb-2"
          >
            Description
          </label>
          <textarea
            id="topic-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={FIELD_CLASS}
            placeholder="Enter description"
            rows={8}
            required
          />
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="border border-gray-400 text-gray-700 py-2 px-4 rounded-sm hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="bg-slate-600 hover:bg-slate-900 disabled:opacity-60 text-white font-bold py-2 px-4 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {saving ? "Saving" : "Save"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
