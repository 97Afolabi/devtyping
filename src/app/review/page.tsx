import { firestoreTopic } from "../../lib/data/firebase/firestore/topics";
import AnimatedTexts from "../../components/homepage/AnimatedTexts";
import ReviewCardsList from "../../components/homepage/ReviewCardsList";

// Rebuild at most once a day. Content writes refresh it sooner.
export const revalidate = 86400;

export default async function Review() {
  const summaries = await firestoreTopic.findAll();
  return (
    <>
      <AnimatedTexts />
      <ReviewCardsList summaries={summaries} />
    </>
  );
}
