import { Metadata } from "next";
import StaticPageLayout from "../../components/layouts/StaticPageLayout";

export const metadata: Metadata = {
  title: "About",
  description:
    "Who built DevTyp.i.ng and why. A typing practice site built on real-world code.",
};

export default function About() {
  return (
    <StaticPageLayout title="About">
      <p>DevTyp.i.ng is a touch-typing practice site.</p>
      <p>
        Most typing practice sites use prose or random characters. This site
        uses real code instead. You type the syntax and structure that
        developers use every day, across many languages and frameworks.
      </p>
      <p>
        The project is open source and uses the MIT licence. The community
        contributes exercises. Each exercise carries a record of its source and
        licence. See the{" "}
        <a href="/attribution" className="underline">
          Attribution
        </a>{" "}
        page for the full list of non-original content and its source.
      </p>
      <p>
        The code is on{" "}
        <a
          href="https://github.com/97Afolabi/devtyping"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          GitHub
        </a>
        . Contributions, bug reports, and exercise submissions are welcome. See
        the{" "}
        <a
          href="https://github.com/97Afolabi/devtyping/blob/main/CONTRIBUTING.md"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          CONTRIBUTING.md
        </a>{" "}
        file in the repository, or use the{" "}
        <a href="/contribute" className="underline">
          in-app contribute form
        </a>
        .
      </p>

      <h2 id="touch-typing" className="font-mono text-xl font-semibold pt-2">
        How to touch type code
      </h2>
      <p>
        Centre the letter keys in front of you. Let your shoulders relax and
        keep your elbows near your sides. Adjust the keyboard height so your
        wrists stay in line with your forearms. Use a light touch and take
        breaks between exercises.
      </p>
      <p>
        Feel for the bumps on <kbd>F</kbd> and <kbd>J</kbd> with your index
        fingers. Rest your other fingers on the neighbouring keys. These are
        your home keys, listed from left to right for each hand.
      </p>
      <ul className="list-disc pl-6">
        <li>
          On US QWERTY, use <kbd>A S D F</kbd> and <kbd>J K L ;</kbd>.
        </li>
        <li>
          On German QWERTZ, use <kbd>A S D F</kbd> and <kbd>J K L Ö</kbd>.
        </li>
        <li>
          On French AZERTY, use <kbd>Q S D F</kbd> and <kbd>J K L M</kbd>.
        </li>
      </ul>
      <p>
        Try typing <code>if (ok)</code> in a blank editor. Keep your eyes on
        the screen. Reach up from <kbd>K</kbd> to <kbd>I</kbd> with your
        right middle finger, then return to <kbd>K</kbd>. Tap the space bar
        with a thumb. On a US keyboard, hold left Shift while your right
        hand types each parenthesis. On other layouts, check where the
        parentheses are before you begin.
      </p>
      <p>
        <a href="/" className="underline">
          Choose an exercise
        </a>{" "}
        and read a few characters ahead. Start slowly enough to match the
        indentation and punctuation. If you keep missing a pair of symbols,
        practise just that pair, then repeat the line. Pick up speed once
        you can type it accurately without looking down.
      </p>
    </StaticPageLayout>
  );
}
