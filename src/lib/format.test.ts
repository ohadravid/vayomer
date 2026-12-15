import { describe, expect, it } from "vitest";
import { maskHardWord, normalize, splitQuoteForHighlight } from "./format";

describe("normalize", () => {
  it("normalizes english case, punctuation, and leading article", () => {
    expect(normalize(" The, Servant! ", "en")).toBe("servant");
  });

  it("normalizes hebrew cantillation and punctuation", () => {
    expect(normalize(" אַבְרָם!! ", "he")).toBe("אברם");
  });

  it("normalizes maqaf and space variants the same in Hebrew", () => {
    expect(normalize("מֶלֶךְ־סְדֹם", "he")).toBe(normalize("מֶלֶךְ סְדֹם", "he"));
  });

  it("unifies divine-name aliases", () => {
    expect(normalize("God", "en")).toBe(normalize("the LORD", "en"));
    expect(normalize("אֱלֹהִים", "he")).toBe(normalize("יְהוָה", "he"));
  });
});

describe("maskHardWord", () => {
  it("masks exact matches", () => {
    const masked = maskHardWord("And they hated him.", "hated", "🪧", "en");
    expect(masked).not.toContain("hated");
    expect(masked).toContain("🪧🪧🪧🪧🪧");
  });

  it("masks Hebrew niqqud variants in main-quote text", () => {
    const quote = "וַיּוֹסִפוּ עוֹד שֹׂנֵא אֹתוֹ עַל־חֲלֹמֹתָיו";
    const masked = maskHardWord(quote, "שְׂנֹא", "🪧", "he");
    expect(masked).not.toContain("שֹׂנֵא");
    expect(masked).toContain("🪧🪧🪧");
  });

  it("masks Hebrew niqqud variants that normalize to the same answer", () => {
    const quote = "וְכִֽי־יִהְיֶה אִישׁ שֹׂנֵא לְרֵעֵהוּ";
    const masked = maskHardWord(quote, "שְׂנֹא", "🪧", "he");
    expect(masked).not.toContain("שֹׂנֵא");
    expect(masked).toContain("🪧🪧🪧");
  });

  it("masks Hebrew hint words when the target appears after a maqaf-joined prefix", () => {
    const quote = "כִּי רִנְנַת רְשָׁעִים מִקָּרוֹב וְשִׂמְחַת חָנֵף עֲדֵי־רָֽגַע";
    const masked = maskHardWord(quote, "רֶגַע", "🪧", "he");
    expect(masked).not.toContain("רָֽגַע");
    expect(masked).toContain("עֲדֵי־🪧🪧🪧");
  });

  it("masks the full Hebrew hint token when yod/vav-insensitive matching finds the word", () => {
    const quote = "וַיִּשָּׂא פָנָיו אֶל־הַחַלּוֹן";
    const masked = maskHardWord(quote, "פָּנָֽיו", "🪧", "he");

    expect(masked).not.toContain("פָנָיו");
    expect(masked).not.toContain("🪧🪧יו");
    expect(masked).toContain("🪧🪧🪧🪧");
  });

  it("partially masks Hebrew substring matches while preserving the suffix", () => {
    const quote = "נִסְעָה";
    const masked = maskHardWord(quote, "נֹסְעִ", "🪧", "he");

    expect(masked).not.toContain("נִסְעָ");
    expect(masked).toBe("🪧🪧🪧ה");
  });
});

describe("splitQuoteForHighlight", () => {
  it("keeps trailing combining niqqud attached to the riddle when masking the bonus word", () => {
    const quote =
      "וַיֹּֽאמֶר־לוֹ פַרְעֹה לֵךְ מֵעָלָי הִשָּׁמֶר לְךָ אֶל־תֹּסֶף רְאוֹת פָּנַי כִּי בְּיוֹם רְאֹתְךָ פָנַי תָּמֽוּת וַיֹּאמֶר מֹשֶׁה כֵּן דִּבַּרְתָּ לֹא־אֹסִף עוֹד רְאוֹת פָּנֶֽיךָ";
    const riddle = "כֵּן דִּבַּרְתָּ לֹא־אֹסִף עוֹד רְאוֹת פָּנֶֽיך";
    const bonus = "פָּנֶֽיךָ";

    const parts = splitQuoteForHighlight(quote, riddle, {
      hardWord: bonus,
      placeholder: "💬",
      lang: "he",
    });

    expect(parts.found).toBe(true);
    if (!parts.found) return;
    expect(parts.riddle).toBe("כֵּן דִּבַּרְתָּ לֹא־אֹסִף עוֹד רְאוֹת 💬💬💬💬");
    expect(parts.after).toBe("");
    expect(`${parts.before}${parts.riddle}${parts.after}`).toBe(maskHardWord(quote, bonus, "💬", "he"));
  });

  it("keeps multiple trailing combining marks attached to the riddle when unmasked and masked", () => {
    const quote = "לֶךְ־לְךָ מֵאַרְצְךָ אֶל־הָאָרֶץ אֲשֶׁר אַרְאֶֽךָּ וְאֶֽעֶשְׂךָ לְגוֹי גָּדוֹל";
    const riddle = "אֲשֶׁר אַרְאֶֽך";

    const unmasked = splitQuoteForHighlight(quote, riddle);
    expect(unmasked.found).toBe(true);
    if (!unmasked.found) return;
    expect(unmasked.riddle).toBe("אֲשֶׁר אַרְאֶֽךָּ");
    expect(unmasked.after).toBe(" וְאֶֽעֶשְׂךָ לְגוֹי גָּדוֹל");
    expect(`${unmasked.before}${unmasked.riddle}${unmasked.after}`).toBe(quote);

    const masked = splitQuoteForHighlight(quote, riddle, {
      hardWord: "אַרְאֶֽךָּ",
      placeholder: "🪧",
      lang: "he",
    });
    expect(masked.found).toBe(true);
    if (!masked.found) return;
    expect(masked.riddle).toBe("אֲשֶׁר 🪧🪧🪧🪧");
    expect(masked.after).toBe(" וְאֶֽעֶשְׂךָ לְגוֹי גָּדוֹל");
    expect(`${masked.before}${masked.riddle}${masked.after}`).toBe(maskHardWord(quote, "אַרְאֶֽךָּ", "🪧", "he"));
  });

  it("does not trigger fuzzy masking inside the riddle when exact bonus matches in context", () => {
    const quote = "וַיֹּאמֶר אַבְרָם הֲרִימֹתִי יָדִי אִם־מִחוּט וְעַד שְׂרֽוֹךְ־נַעַל";
    const riddle = "אִם־מִחוּט וְעַד שְׂרֽוֹךְ־נַעַל";

    const parts = splitQuoteForHighlight(quote, riddle, {
      hardWord: "יָדִי",
      placeholder: "🪧",
      lang: "he",
    });

    expect(parts.found).toBe(true);
    if (!parts.found) return;
    expect(parts.riddle).toBe(riddle);
    expect(parts.before).toContain("🪧🪧");
    expect(parts.before).not.toContain("יָדִי");
  });

  it("expands across a bonus replacement overlapping a riddle boundary", () => {
    const quote = "And Abram said, behold my house today.";
    const parts = splitQuoteForHighlight(quote, "hold my hou", {
      hardWord: "house",
      placeholder: "🪧",
      lang: "en",
    });

    expect(parts.found).toBe(true);
    if (!parts.found) return;
    expect(parts.before).toBe("And Abram said, be");
    expect(parts.riddle).toBe("hold my 🪧🪧🪧🪧🪧");
    expect(parts.after).toBe(" today.");
    expect(`${parts.before}${parts.riddle}${parts.after}`).toBe(maskHardWord(quote, "house", "🪧", "en"));
  });

  it("returns masked full quote when the riddle is missing", () => {
    const quote = "And they hated him.";
    const parts = splitQuoteForHighlight(quote, "missing riddle", {
      hardWord: "hated",
      placeholder: "🪧",
      lang: "en",
    });

    expect(parts).toEqual({
      found: false,
      full: "And they 🪧🪧🪧🪧🪧 him.",
    });
  });
});
