import { describe, expect, it } from "vitest";
import type { CoworkerRequest, CoworkerRequestProgress } from "../../shared/coworker-requests.ts";
import type { PullRequest, RequestComment } from "../pull-requests.ts";
import { reviewersOf, reviewersOfCoworker } from "./reviewers.ts";

const says = (reviewers: readonly { readonly name: string; readonly says: string }[]) => reviewers.map(({ name, says: text }) => `${name}: ${text}`);

describe("the reviewers of the player's pull request (PC-11)", () => {
  const open: PullRequest = {
    number: 1, branch: "TP-1042", title: "Show Open", text: "", author: "Alex", reviewers: ["marcus", "sam"], openedAt: 0, head: "a", status: "open", comments: [],
  };
  const comment = (more: Partial<RequestComment>): RequestComment => ({ from: "marcus", at: 1, text: "Hm.", ...more });
  const after = (more: Partial<PullRequest>) => says(reviewersOf({ ...open, ...more }));

  it("have done nothing at first, and nobody looks late after one approval", () => {
    expect(after({})).toEqual(["Marcus Obi: Nothing yet", "Sam Whitfield: Nothing yet"]);
    expect(after({ comments: [comment({ approves: true }), comment({})] })).toEqual(["Marcus Obi: Approved", "Sam Whitfield: Not needed"]);
  });

  it("asked for a change until they approve, also when the player has answered", () => {
    const asked = comment({ asksForChange: true, replies: ["It is on purpose."] });
    const expected = ["Marcus Obi: Asked for a change", "Sam Whitfield: Nothing yet"];
    expect(after({ comments: [asked] })).toEqual(expected);
    expect(after({ comments: [comment({ asksForChange: true }), comment({ from: "player", text: "It is on purpose." })] })).toEqual(expected);
    expect(after({ comments: [asked, comment({ approves: true })] })).toEqual(["Marcus Obi: Approved", "Sam Whitfield: Not needed"]);
  });

  it("have nothing left to do when it is merged or closed", () => {
    expect(after({ status: "merged", comments: [comment({ approves: true })] })).toEqual(["Marcus Obi: Approved", "Sam Whitfield: Not needed"]);
    expect(after({ status: "closed" })).toEqual(["Marcus Obi: No review", "Sam Whitfield: No review"]);
  });

  it("are the other developers on a day that did not save them, and never the author", () => {
    const { reviewers: _, ...older } = open;
    expect(says(reviewersOf(older))).toEqual(["Marcus Obi: Nothing yet", "Sam Whitfield: Nothing yet"]);
    expect(says(reviewersOf({ ...older, author: "Sam Whitfield" }))).toEqual(["Marcus Obi: Nothing yet"]);
  });
});

describe("the reviewers of a coworker's pull request (PC-14)", () => {
  const request = { id: "a-60", repository: "a", number: 60, author: "sam" } as unknown as CoworkerRequest;
  const after = (more: Partial<CoworkerRequestProgress>, author: "sam" | "marcus" = "sam") =>
    says(reviewersOfCoworker({ request: { ...request, author }, progress: { id: "a-60", status: "open", comments: [], ...more } }, "Alex"));
  const remark = { file: "A.cs", line: 1, concern: "crash" } as const;

  it("include the player, who does not have to do anything", () => {
    expect(after({})).toEqual(["Marcus Obi: Nothing yet", "Alex (you): If you like"]);
    expect(after({}, "marcus")).toEqual(["Sam Whitfield: Nothing yet", "Alex (you): If you like"]);
    expect(after({ status: "merged", comments: [{ from: "marcus", at: 1, text: "Fine.", approves: true }] })).toEqual(["Marcus Obi: Approved", "Alex (you): Not needed"]);
  });

  it("show what the player has done, and one approval is enough here, too", () => {
    expect(after({ review: { at: 1, approves: false, remarks: [remark, remark] } })).toEqual(["Marcus Obi: Nothing yet", "Alex (you): Sent 2 remarks"]);
    expect(after({ review: { at: 1, approves: true, remarks: [] } })).toEqual(["Marcus Obi: Not needed", "Alex (you): Approved"]);
  });

  it("want a correction when they write without an approval. What the author says does not count", () => {
    const comments = [{ from: "sam", at: 1, text: "Hm." }, { from: "marcus", at: 2, text: "One thing." }] as const;
    expect(after({ comments })).toEqual(["Marcus Obi: Asked for a change", "Alex (you): Not needed"]);
    expect(after({ comments: [...comments, { from: "marcus", at: 3, text: "Good.", approves: true }] })).toEqual(["Marcus Obi: Approved", "Alex (you): Not needed"]);
    expect(after({ comments: comments.slice(0, 1) }, "marcus")).toEqual(["Sam Whitfield: Asked for a change", "Alex (you): Not needed"]);
  });
});
