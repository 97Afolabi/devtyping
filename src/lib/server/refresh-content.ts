import { revalidatePath } from "next/cache";

// These pages are built ahead of time. They list topics and samples.
const PREBUILT_PATHS = [
  "/",
  "/review",
  "/attribution",
  "/sitemap.xml",
  "/llms.txt",
];

// Call this after a write that changes a topic or a sample.
export function refreshContentPages(): void {
  for (const path of PREBUILT_PATHS) {
    try {
      revalidatePath(path);
    } catch (error) {
      // The write already succeeded. The 24 hour backstop refreshes the page.
      console.error(`refreshContentPages failed for ${path}`, error);
    }
  }
}
