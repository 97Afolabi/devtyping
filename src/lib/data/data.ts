import { SampleUnselectedProp } from "../interfaces/Editor";
import {
  Exercise,
  ExerciseDetails,
  ExerciseSummary,
} from "../interfaces/Exercise";
import { firestoreExercise } from "./firebase/firestore/exercises";
import { firestoreTopic } from "./firebase/firestore/topics";
import { isFresh, REVIEW_CACHE_TTL_MS } from "./indexeddb/freshness";
import {
  IDBExercise,
  IDBExerciseDetails,
  IDBInactiveExercise,
  IDBTopic,
  deleteIDB,
} from "./indexeddb/indexeddb";

export const topic = {
  async getActiveExercises(slug: string): Promise<SampleUnselectedProp> {
    let cached: SampleUnselectedProp | undefined;
    try {
      // check if it exists in IndexedDB
      let topic: SampleUnselectedProp;
      topic = await IDBTopic.get(slug);
      if (topic) {
        // add exercises summary
        topic.samples = await IDBTopic.getExerciseSummary(slug);
        cached = topic;
      }
      if (topic && topic.samples.length && isFresh(topic)) {
        return topic;
      }
      // else the cache is empty or expired, so pull from Firestore
      topic = (await firestoreTopic.findById(
        slug,
      )) as unknown as SampleUnselectedProp;

      // add to IndexedDB
      if (topic) {
        await IDBTopic.set(topic);
      }
      const exerciseArr = await firestoreExercise.findAllActive(slug);
      topic.samples = exerciseArr;
      await IDBExercise.replaceForTopic(slug, exerciseArr);
      return topic;
    } catch (error) {
      console.error(error);
      // An expired copy is better than an error when Firestore is not reachable.
      if (cached?.samples.length) {
        return cached;
      }
      await deleteIDB();
      throw new Error("Unable to get topic. Please refresh the page");
    }
  },

  async getInactiveExercises(slug: string): Promise<SampleUnselectedProp> {
    let cached: SampleUnselectedProp | undefined;
    try {
      // check if it exists in IndexedDB
      let topic: SampleUnselectedProp;
      topic = await IDBTopic.get(slug);
      if (topic) {
        // add exercises summary
        topic.samples = await IDBTopic.getInactiveExerciseSummary(slug);
        cached = topic;
      }
      if (
        topic &&
        topic.samples.length &&
        isFresh(topic, Date.now(), REVIEW_CACHE_TTL_MS)
      ) {
        return topic;
      }

      // the cache is empty or expired, so pull from Firestore
      topic = (await firestoreTopic.findById(
        slug,
      )) as unknown as SampleUnselectedProp;

      // add to IndexedDB
      if (topic) {
        await IDBTopic.set(topic);
      }
      const exerciseArr = await firestoreExercise.findAllInactive(slug);
      topic.samples = exerciseArr;
      await IDBInactiveExercise.replaceForTopic(slug, exerciseArr);
      return topic;
    } catch (error) {
      console.error(error);
      if (cached?.samples.length) {
        return cached;
      }
      await deleteIDB();
      throw new Error("Unable to get topic. Please refresh the page");
    }
  },

  // Persists server-fetched data (e.g. SSR initialData) into IndexedDB
  // without hitting the network, so a subsequent client-side read can be
  // served from cache instead of re-fetching data the server already sent.
  async warmCache(
    data: SampleUnselectedProp,
    prefix: "" | "review",
  ): Promise<void> {
    await IDBTopic.set(data);
    const replaceExercises =
      prefix === "review"
        ? IDBInactiveExercise.replaceForTopic
        : IDBExercise.replaceForTopic;
    await replaceExercises(data.slug, data.samples);
  },
};

export const exercise = {
  // Move the cached summary to the store that matches its new state.
  // Clear the cached topic list, so the next read loads the true list.
  async cacheStatusChange(
    data: ExerciseSummary,
    isActive: boolean,
  ): Promise<void> {
    const updated = { ...data, isActive, updatedAt: new Date() };
    await Promise.all([
      isActive ? IDBExercise.set(updated) : IDBInactiveExercise.set(updated),
      isActive
        ? IDBInactiveExercise.del(data.slug!)
        : IDBExercise.del(data.slug!),
      IDBTopic.del(data.topicSlug),
    ]);
  },

  async getActive(slug: string): Promise<Exercise> {
    let cached: Exercise | undefined;
    try {
      let exercise: Exercise;
      let details: ExerciseDetails;
      // check if summary and text exists in indexed db
      [exercise, details] = await Promise.all([
        IDBExercise.get(slug),
        IDBExerciseDetails.get(slug),
      ]);
      cached = exercise && details ? { ...exercise, ...details } : undefined;
      if (cached && isFresh(details)) {
        // append text and contributors
        exercise.text = details.text;
        exercise.contributors = details.contributors;
        return exercise;
      }

      // else  fetch from Firestore
      const data = await firestoreExercise.findById(slug);
      const { summary, detail } = data;
      // update indexed db
      await Promise.all([
        IDBExercise.set(summary),
        IDBExerciseDetails.set(detail),
      ]);
      return { ...summary, ...detail };
    } catch (error) {
      console.error(error);
      // An expired copy is better than an error when Firestore is not reachable.
      if (cached) {
        return cached;
      }
      await deleteIDB();
      throw new Error("Unable to get exercise. Please refresh the page");
    }
  },

  async getInactive(slug: string): Promise<Exercise> {
    let cached: Exercise | undefined;
    try {
      let exercise: Exercise;
      let details: ExerciseDetails;
      // check if summary and text exists in indexed db
      [exercise, details] = await Promise.all([
        IDBInactiveExercise.get(slug),
        IDBExerciseDetails.get(slug),
      ]);
      cached = exercise && details ? { ...exercise, ...details } : undefined;
      if (cached && isFresh(details, Date.now(), REVIEW_CACHE_TTL_MS)) {
        // append text and contributors
        exercise.text = details.text;
        exercise.contributors = details.contributors;
        return exercise;
      }

      // else fetch from Firestore
      const data = await firestoreExercise.findById(slug);
      const { summary, detail } = data;
      // update indexed db
      await Promise.all([
        IDBInactiveExercise.set(summary),
        IDBExerciseDetails.set(detail),
      ]);
      return { ...summary, ...detail };
    } catch (error) {
      console.error(error);
      // An expired copy is better than an error when Firestore is not reachable.
      if (cached) {
        return cached;
      }
      await deleteIDB();
      throw new Error("Unable to get exercise. Please refresh the page");
    }
  },

  // Persists server-fetched data (e.g. SSR initialData) into IndexedDB
  // without hitting the network, so a subsequent client-side read can be
  // served from cache instead of re-fetching data the server already sent.
  async warmCache(data: Exercise, prefix: "" | "review"): Promise<void> {
    const summary: ExerciseSummary = {
      id: data.id,
      slug: data.slug,
      title: data.title,
      topicSlug: data.topicSlug,
      author: data.author,
      downVotes: data.downVotes,
      upVotes: data.upVotes,
      isActive: data.isActive,
      source: data.source,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
    const details: ExerciseDetails = {
      slug: data.slug,
      prerequisite: data.prerequisite,
      contributors: data.contributors,
      text: data.text,
      practiceLinks: data.practiceLinks,
      category: data.category,
      lineCount: data.lineCount,
      difficulty: data.difficulty,
    };

    await Promise.all([
      prefix === "review"
        ? IDBInactiveExercise.set(summary)
        : IDBExercise.set(summary),
      IDBExerciseDetails.set(details),
    ]);
  },
};
