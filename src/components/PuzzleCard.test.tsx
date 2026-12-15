import React from "react";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { describe, expect, it, vi } from "vitest";
import { PuzzleCard } from "./PuzzleCard";
import { maskHardWord, pickHardWordPlaceholderForId, splitQuoteForHighlight } from "../lib/format";
import type { Lang, PuzzleItem } from "../types";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { resolvedLanguage: language } }),
}));

let language: Lang = "en";
const puzzles = ["006", "009", "011"].flatMap((chapter) => {
  const payload = JSON.parse(readFileSync(`data/manual_quotes/genesis-${chapter}.json`, "utf8"));
  return payload.items as PuzzleItem[];
});

function renderCard(puzzle: PuzzleItem, props: { revealed?: boolean; quoteRevealed?: boolean; sourceRevealed?: boolean } = {}) {
  const html = renderToStaticMarkup(
    <PuzzleCard
      puzzle={puzzle}
      revealed={false}
      quoteRevealed={false}
      sourceRevealed={false}
      dateLabel="2026-10-18"
      onClear={() => {}}
      {...props}
    />
  );
  return new JSDOM(html).window.document;
}

describe.each(["en", "he"] as const)("PuzzleCard masking in %s", (lang) => {
  it("keeps today's riddle visible when the exact bonus is only in its context", () => {
    language = lang;
    const puzzle = JSON.parse(readFileSync("data/manual_quotes/genesis-014.json", "utf8")).items[0] as PuzzleItem;
    const document = renderCard(puzzle);

    expect(document.querySelector("#fullQuote .highlight")?.textContent).toBe(puzzle[lang].riddle);
    expect(document.querySelector("#fullQuote")?.textContent).not.toContain(puzzle[lang].bonus);
    expect(document.querySelector("#fullQuote .quote-hidden .quote-emoji")).not.toBeNull();
  });

  it.each(puzzles)("keeps surrounding text hidden when the bonus is in $id's riddle", (puzzle) => {
    language = lang;
    const document = renderCard(puzzle);
    const text = puzzle[lang];
    const placeholder = pickHardWordPlaceholderForId(puzzle.id);
    const highlighted = document.querySelector("#fullQuote .highlight");

    expect(highlighted?.textContent).toBe(maskHardWord(text.riddle, text.bonus!, placeholder, lang));
    expect(highlighted?.textContent).not.toContain(text.bonus);
    const hiddenText = [...document.querySelectorAll("#fullQuote .quote-hidden.veil")]
      .map((node) => node.textContent).join("");
    expect(hiddenText.length).toBeGreaterThan(0);
    expect(document.querySelector("#puzzleCard.quote-revealed")).toBeNull();
    expect(document.querySelector("#puzzleCard.revealed")).toBeNull();
    expect(document.querySelector("#refLine")?.textContent).toBe("");
  });

  it("keeps the bonus masked when the quote and source are revealed", () => {
    language = lang;
    const puzzle = puzzles[0];
    const document = renderCard(puzzle, { quoteRevealed: true, sourceRevealed: true });
    expect(document.querySelector("#puzzleCard.quote-revealed")).not.toBeNull();
    expect(document.querySelector("#fullQuote .highlight")).not.toBeNull();
    expect(document.querySelector("#fullQuote")?.textContent).not.toContain(puzzle[lang].bonus);
  });

  it("restores the complete quote when answers are revealed", () => {
    language = lang;
    const puzzle = puzzles[0];
    const document = renderCard(puzzle, { revealed: true, sourceRevealed: true });
    expect(document.querySelector("#puzzleCard.revealed")).not.toBeNull();
    expect(document.querySelector("#fullQuote")?.textContent).toBe(puzzle[lang].quote);
  });

  it("hides the full passage if the riddle cannot be located", () => {
    language = lang;
    const puzzle = puzzles[0];
    const mismatched = { ...puzzle, [lang]: { ...puzzle[lang], riddle: "missing riddle" } };
    const document = renderCard(mismatched);
    expect(document.querySelector("#fullQuote > .quote-hidden.veil")?.textContent)
      .toBe(document.querySelector("#fullQuote")?.textContent);
  });
});

describe("PuzzleCard exodus-10-29-29 regression and corpus highlight invariants", () => {
  const exodusTen = JSON.parse(readFileSync("data/processed/generated_options/exodus-010.json", "utf8"))
    .items as PuzzleItem[];
  const exodus1029 = exodusTen.find((item) => item.id === "exodus-10-29-29");

  it("highlights exodus-10-29-29 in Hebrew with masked bonus and keeps context veiled", () => {
    expect(exodus1029).toBeDefined();
    language = "he";
    const puzzle = exodus1029!;
    const placeholder = pickHardWordPlaceholderForId(puzzle.id);

    const hiddenDoc = renderCard(puzzle);
    const highlighted = hiddenDoc.querySelector("#fullQuote .highlight");
    expect(highlighted).not.toBeNull();
    expect(highlighted?.textContent).toContain(placeholder);
    expect(highlighted?.textContent).not.toContain("פָּנֶֽיך");
    expect(highlighted?.textContent).not.toContain(puzzle.he.bonus);
    expect(hiddenDoc.querySelectorAll("#fullQuote > .quote-hidden.veil").length).toBe(2);
    expect(hiddenDoc.querySelector("#fullQuote > .quote-hidden.veil")?.textContent).not.toBe(
      hiddenDoc.querySelector("#fullQuote")?.textContent
    );

    const revealedDoc = renderCard(puzzle, { revealed: true, sourceRevealed: true });
    expect(revealedDoc.querySelector("#fullQuote")?.textContent).toBe(puzzle.he.quote);
    expect(revealedDoc.querySelector("#fullQuote .highlight")?.textContent?.endsWith("פָּנֶֽיךָ")).toBe(true);
  });

  it("highlights exodus-10-29-29 in English with masked context bonus", () => {
    expect(exodus1029).toBeDefined();
    language = "en";
    const puzzle = exodus1029!;
    const document = renderCard(puzzle);

    expect(document.querySelector("#fullQuote .highlight")?.textContent).toBe(puzzle.en.riddle);
    expect(document.querySelector("#fullQuote")?.textContent).not.toContain(puzzle.en.bonus);
    expect(document.querySelector("#fullQuote .quote-hidden .quote-emoji")).not.toBeNull();
  });

  it("highlights every riddle in the entire quote corpus without dropping combining marks", () => {
    const dirs = ["data/processed/generated_options", "data/manual_quotes"];
    const allPuzzles = dirs.flatMap((dir) =>
      readdirSync(dir)
        .filter((file) => file.endsWith(".json"))
        .sort()
        .flatMap((file) => {
          const payload = JSON.parse(readFileSync(path.join(dir, file), "utf8")) as { items: PuzzleItem[] };
          return payload.items;
        })
    );

    expect(allPuzzles.length).toBeGreaterThan(0);

    for (const puzzle of allPuzzles) {
      const placeholder = pickHardWordPlaceholderForId(puzzle.id);
      for (const lang of ["en", "he"] as const) {
        const text = puzzle[lang];
        const bonus = text.bonus ?? "";
        const parts = splitQuoteForHighlight(text.quote, text.riddle, {
          hardWord: bonus,
          placeholder,
          lang,
        });

        expect(parts.found, `${puzzle.id} (${lang}) riddle not found`).toBe(true);
        if (!parts.found) continue;
        expect(parts.riddle.trim().length, `${puzzle.id} (${lang}) empty highlighted riddle`).toBeGreaterThan(0);
        expect(`${parts.before}${parts.riddle}${parts.after}`).toBe(
          maskHardWord(text.quote, bonus, placeholder, lang)
        );
        expect(parts.after, `${puzzle.id} (${lang}) starts after-span with combining mark`).not.toMatch(/^\p{Mn}/u);
      }
    }
  });
});
