// Finds mistakes in the pages of the invented web. Returns one readable line per mistake.

import type { AnswersFile, ContentFiles } from "../src/shared/formats/mission.ts";
import { linksIn, readWebPage, type WebPage } from "../src/shared/formats/web-page.ts";
import { answerHeaderSchema, pageHeaderSchema } from "../src/shared/formats/web-page-schema.ts";
import { ANSWER_IDS, isMissionId } from "../src/shared/missions.ts";
import { BROWSER_HOME, TEST_SITE } from "../src/shared/state.ts";
import { textProblems } from "./content-text.ts";

const STORY_DATE = "2015-11-17";

function readChecked(text: string, report: (problem: string) => void): WebPage | undefined {
  let page: WebPage;
  try {
    page = readWebPage(text);
  } catch (error) {
    report((error as Error).message);
    return undefined;
  }
  const { answers, body, ...header } = page;
  const results = [
    { where: "", result: pageHeaderSchema.safeParse(header) },
    ...answers.map(({ body: _body, ...answer }, index) => ({
      where: `answer ${index + 1}: `,
      result: answerHeaderSchema.safeParse(answer),
    })),
  ];
  const issues = results.flatMap(({ where, result }) =>
    (result.error?.issues ?? []).map(({ path, message }) => `${where}${path.join(".") || "header"}: ${message}`));
  issues.forEach(report);
  if (!body) {
    report("has no text below its header");
  }
  return issues.length === 0 ? page : undefined;
}

/** The answers of a mission, or the agreed ones as long as nobody has written the mission. */
function answerIds(mission: string, content: ContentFiles): readonly string[] | undefined {
  const written = content[`missions/${mission}/answers.json`];
  if (written) {
    return (JSON.parse(written) as AnswersFile).answers.map(({ id }) => id);
  }
  return isMissionId(mission) ? ANSWER_IDS[mission] : undefined;
}

/**
 * Every mistake in all pages together, because pages link to each other.
 * `content` holds the mission files. A page may name a real mission that nobody has written yet.
 */
export function webPageProblems(pages: Readonly<Record<string, string>>, content: ContentFiles): string[] {
  const problems: string[] = [];
  const known = new Map<string, string>();
  const read: { path: string; page: WebPage }[] = [];

  for (const [path, text] of Object.entries(pages)) {
    const page = readChecked(text, (problem) => problems.push(`${path}: ${problem}`));
    if (page) {
      const other = known.get(page.address);
      if (other) {
        problems.push(`${path}: address: ${other} already uses ${page.address}`);
      }
      known.set(page.address, path);
      read.push({ path, page });
    }
  }

  for (const { path, page } of read) {
    const report = (problem: string) => problems.push(`${path}: ${problem}`);
    const posts = [page, ...page.answers];

    if (page.kind === "question" ? page.votes === undefined : page.votes !== undefined || page.answers.length > 0) {
      report(page.kind === "question" ? "votes: a question needs votes" : "only a question can have votes and answers");
    }
    if ((page.usefulness === "duplicate") !== (page.duplicateOf !== undefined)) {
      report("duplicateOf: goes together with usefulness: duplicate");
    }
    if (page.answers.filter((answer) => answer.accepted).length > 1) {
      report("only one answer can be accepted");
    }
    for (const { date } of posts) {
      if (date > STORY_DATE) {
        report(`date: ${date} is after the story takes place (${STORY_DATE})`);
      }
      if (date < page.date) {
        report(`date: an answer from ${date} is older than its page`);
      }
    }

    const links = [...posts.flatMap(({ body }) => linksIn(body)), ...page.duplicateOf ? [page.duplicateOf] : []];
    for (const link of links) {
      const [site = ""] = link.split(/[/?]/);
      if (!known.has(link) && site !== BROWSER_HOME && site !== TEST_SITE) {
        report(`links to ${link}, and no page has that address`);
      }
    }
    for (const { mission, answer } of posts.flatMap(({ leadsTo }) => leadsTo ?? [])) {
      const known = answerIds(mission, content);
      if (!known) {
        report(`leadsTo: there is no mission "${mission}"`);
      } else if (!known.includes(answer)) {
        report(`leadsTo: ${mission} has no answer "${answer}". It has: ${known.join(", ")}`);
      }
    }
    // Only brands: braces are ordinary in code, and web pages never mention the player.
    for (const problem of new Set(textProblems(pages[path]!).filter((text) => text.startsWith("names")))) {
      report(problem);
    }
  }
  return problems;
}
