"use client";
import { useCallback, useEffect, useState } from "react";
import { firestoreTopic } from "../../lib/data/firebase/firestore/topics";
import { TopicSummary } from "../../lib/interfaces/TopicSummary";
import SuccessMessage from "../../components/editor/SuccessMessage";
import ValidationError from "../../components/editor/ValidationError";
import TopicDialog, {
  EditableTopic,
} from "../../components/topics/TopicDialog";
import Pagination from "../../components/Pagination";
import { isAdmin } from "../../components/IsAuth";
import { paginate } from "../../lib/pagination";

const TOPICS_PER_PAGE = 10;

type TopicRow = TopicSummary & { description?: string };

const Topics = () => {
  const [topics, setTopics] = useState<TopicRow[]>([]);
  const [page, setPage] = useState(1);
  const [loadError, setLoadError] = useState("");
  const [success, setSuccess] = useState<string[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EditableTopic | null>(null);

  const loadTopics = useCallback(async () => {
    try {
      const all = (await firestoreTopic.findAll()) as TopicRow[];
      setTopics([...all].sort((a, b) => a.title.localeCompare(b.title)));
      setLoadError("");
    } catch {
      setLoadError("Unable to load topics");
    }
  }, []);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  const pageData = paginate(topics, page, TOPICS_PER_PAGE);

  const openAdd = () => {
    setEditing(null);
    setSuccess([]);
    setDialogOpen(true);
  };

  const openEdit = (topic: TopicRow) => {
    setEditing(topic);
    setSuccess([]);
    setDialogOpen(true);
  };

  const handleSaved = async (message: string) => {
    setDialogOpen(false);
    setSuccess([message]);
    await loadTopics();
  };

  return (
    <div className="flex justify-center min-h-screen mx-3 py-8">
      <div className="w-full max-w-3xl">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold">Topics</h1>
          <button
            type="button"
            onClick={openAdd}
            className="bg-slate-600 hover:bg-slate-900 text-white font-bold py-2 px-4 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Add topic
          </button>
        </div>

        {success.length > 0 && <SuccessMessage messages={success} />}
        {loadError && <ValidationError errors={[loadError]} />}

        <ul className="border border-gray-400 rounded-sm divide-y divide-gray-400 bg-white">
          {pageData.items.map((topic) => (
            <li
              key={topic.slug}
              className="flex items-center justify-between gap-3 p-3"
            >
              <div className="min-w-0">
                <p className="font-bold truncate">{topic.title}</p>
                <p className="text-xs text-gray-600">
                  /{topic.slug} · {topic.countActive} active ·{" "}
                  {topic.countInactive} pending
                </p>
              </div>
              <button
                type="button"
                onClick={() => openEdit(topic)}
                aria-label={`Edit ${topic.title}`}
                className="border border-gray-400 text-gray-700 py-1 px-3 rounded-sm hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                Edit
              </button>
            </li>
          ))}
          {topics.length === 0 && !loadError && (
            <li className="p-3 text-sm text-gray-600">No topics yet</li>
          )}
        </ul>

        <Pagination
          label="Topics pages"
          page={pageData.page}
          totalPages={pageData.totalPages}
          first={pageData.first}
          last={pageData.last}
          total={pageData.total}
          onPageChange={setPage}
        />
      </div>

      <TopicDialog
        open={dialogOpen}
        topic={editing}
        onClose={() => setDialogOpen(false)}
        onSaved={handleSaved}
      />
    </div>
  );
};

export default isAdmin(Topics);
