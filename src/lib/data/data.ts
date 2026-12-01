import { adjustSpaces } from "../constants/strings";
import { SampleUnselectedProp } from "../interfaces/Editor";
import {
  Exercise,
  ExerciseDetails,
  ExerciseSummary,
  Verification,
} from "../interfaces/Exercise";
import { firestoreExercise } from "./firebase/firestore/exercises";
import { firestoreTopic } from "./firebase/firestore/topics";
import {
  IDBExercise,
  IDBExerciseDetails,
  IDBInactiveExercise,
  IDBTopic,
  deleteIDB,
} from "./indexeddb/indexeddb";

export const topic = {
  async getActiveExercises(slug: string): Promise<SampleUnselectedProp> {
    try {
      // check if it exists in IndexedDB
      let topic: SampleUnselectedProp;
      topic = await IDBTopic.get(slug);
      if (topic) {
        // add exercises summary
        topic.samples = await IDBTopic.getExerciseSummary(slug);
      }
      if (topic && topic.samples.length) {
        return topic;
      }
      // else  pull from Firestore
      topic = (await firestoreTopic.findById(
        slug,
      )) as unknown as SampleUnselectedProp;

      // add to IndexedDB
      if (topic) {
        await IDBTopic.set(topic);
      }
      const exerciseArr = await firestoreExercise.findAllActive(slug);
      topic.samples = exerciseArr;
      await IDBExercise.saveMany(exerciseArr);
      return topic;
    } catch (error) {
      console.error(error);
      await deleteIDB();
      throw new Error("Unable to get topic. Please refresh the page");
    }
  },

  async getInactiveExercises(slug: string): Promise<SampleUnselectedProp> {
    try {
      // check if it exists in IndexedDB
      let topic: SampleUnselectedProp;
      topic = await IDBTopic.get(slug);
      if (topic) {
        // add exercises summary
        topic.samples = await IDBTopic.getInactiveExerciseSummary(slug);
      }
      if (topic && topic.samples.length) {
        return topic;
      }

      // pull from Firestore
      topic = (await firestoreTopic.findById(
        slug,
      )) as unknown as SampleUnselectedProp;

      // add to IndexedDB
      if (topic) {
        await IDBTopic.set(topic);
      }
      const exerciseArr = await firestoreExercise.findAllInactive(slug);
      topic.samples = exerciseArr;
      await IDBInactiveExercise.saveMany(exerciseArr);
      return topic;
    } catch (error) {
      console.error(error);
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
    const saveExercises =
      prefix === "review" ? IDBInactiveExercise.saveMany : IDBExercise.saveMany;
    await saveExercises(data.samples);
  },
};

export const exercise = {
  async save({
    title,
    topic,
    text,
    author,
  }: {
    title: string;
    topic: string;
    text: string;
    author: string;
  }): Promise<void> {
    try {
      await firestoreExercise.save({
        title,
        topicSlug: topic,
        text: adjustSpaces(text),
        author,
        upVotes: 0,
        downVotes: 0,
        isActive: false,
      });

      await firestoreTopic.updateInactiveCount(topic, "up");
    } catch {
      throw new Error("Unable to save exercise");
    }
  },

  async getVerification(
    slug: string,
  ): Promise<{ verification?: Verification; contentHash?: string }> {
    try {
      return await firestoreExercise.findVerification(slug);
    } catch {
      return {};
    }
  },

  async getActive(slug: string): Promise<Exercise> {
    try {
      let exercise: Exercise;
      let details: ExerciseDetails;
      // check if summary and text exists in indexed db
      [exercise, details] = await Promise.all([
        IDBExercise.get(slug),
        IDBExerciseDetails.get(slug),
      ]);
      if (exercise && details) {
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
      await deleteIDB();
      throw new Error("Unable to get exercise. Please refresh the page");
    }
  },

  async getInactive(slug: string): Promise<Exercise> {
    try {
      let exercise: Exercise;
      let details: ExerciseDetails;
      // check if summary and text exists in indexed db
      [exercise, details] = await Promise.all([
        IDBInactiveExercise.get(slug),
        IDBExerciseDetails.get(slug),
      ]);
      if (exercise && details) {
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
