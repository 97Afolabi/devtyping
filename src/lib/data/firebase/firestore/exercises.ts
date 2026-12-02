import { updateDoc } from "firebase/firestore";
import { SampleSelectedProp } from "../../../interfaces/Editor";
import {
  ExerciseDetails,
  ExerciseSummary,
} from "../../../interfaces/Exercise";
import { firestore } from "./firestore";

export const firestoreExercise = {
  async findAllActive(topicSlug: string): Promise<ExerciseSummary[]> {
    try {
      const data = await firestore.findWhere<ExerciseSummary>(
        "exercises",
        {
          field: "topicSlug",
          operator: "==",
          value: topicSlug,
        },
        {
          field: "isActive",
          operator: "==",
          value: true,
        },
      );
      return data;
    } catch (e) {
      console.error("Error fetching documents: ", e);
      throw new Error("Error fetching documents");
    }
  },

  async findAllInactive(topicSlug: string): Promise<ExerciseSummary[]> {
    try {
      const data = await firestore.findWhere<ExerciseSummary>(
        "exercises",
        {
          field: "topicSlug",
          operator: "==",
          value: topicSlug,
        },
        {
          field: "isActive",
          operator: "==",
          value: false,
        },
      );
      return data;
    } catch (e) {
      console.error("Error fetching documents: ", e);
      throw new Error("Error fetching documents");
    }
  },

  async findById(
    id: string,
  ): Promise<{ summary: ExerciseSummary; detail: SampleSelectedProp }> {
    try {
      const [summary, detail] = await Promise.all([
        firestore.findById<ExerciseSummary>("exercises", id),

        firestore.findById<SampleSelectedProp>("exercise_details", id),
      ]);
      return { summary, detail };
    } catch (e) {
      console.error("Error fetching document: ", e);
      throw new Error("Error fetching document");
    }
  },

  // Always reads from Firestore. The result changes after the text is cached.
  async findVerification(
    id: string,
  ): Promise<Pick<ExerciseDetails, "verification" | "contentHash">> {
    const detail = await firestore.findById<ExerciseDetails>(
      "exercise_details",
      id,
    );
    return {
      verification: detail.verification,
      contentHash: detail.contentHash,
    };
  },

  async setStatus(id: string, isActive: boolean): Promise<void> {
    try {
      const docRef = firestore.getDocRef("exercises", id);
      await updateDoc(docRef, {
        isActive,
        updatedAt: new Date(),
      });
    } catch (e) {
      console.error("Error updating status: ", e);
      throw new Error("Error updating status");
    }
  },
};
