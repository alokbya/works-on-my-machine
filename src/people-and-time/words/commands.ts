// The commands that Marcus pastes from his own terminal (PPL-6). Every one works exactly as it is, but it does his job and
// not the player's. He says what has to change, and never writes the changed command.
//
// These fit every ticket. The commands of one ticket are in its mission.json.

import type { Work } from "../state.ts";
import type { PastedCommand } from "../../shared/formats/mission.ts";

export const ask = "Is there a command for that?";
export const askWhichPart = "Which part do I change?";

export const leadIns = [
  "Straight from my terminal:",
  "I ran this an hour ago, and nothing caught fire:",
  "This one is from my history. It did its job:",
  "Here's mine. I use it more often than I'd like:",
] as const;

/** The player got the same command for an earlier ticket. */
export const again = [
  "You've had this one today. It still works:",
  "Same command as before. That's what's nice about them:",
] as const;

/** In person, before the command arrives in the chat. */
export const inPerson = [
  "There is. I'll send it to you. Nobody should have to type what somebody else says out loud.",
  "Yes. Look at your chat in a minute. I have to find it first, and my history goes back to 2009.",
] as const;
export const onItsWay = "I'm already looking for it. It'll be in your chat.";

export const notSeenYet = "Open the page from the ticket first. There's no command for looking at it.";

export const noCommand = [
  "Not for that one. Some things you have to read.",
  "No. I went through my whole history, and I only learned something about myself.",
  "There isn't one. If there were, they wouldn't need two of us.",
] as const;

const search: PastedCommand = {
  command: 'grep -rn "ConnectionStrings" src --include=*.cs',
  change: "I was looking for the connection string. Look for a word from your page instead, and do it in the .tsx files.",
  explained: "The word in quotes is what it looks for. What comes after --include= says in which files. The star is any name, so only the ending changes.",
};

const rebuild: PastedCommand = {
  command: "mule src/CustomerLookup.Data/CustomerLookup.Data.csproj /t:Build /p:Configuration=Release /v:minimal",
  change: "That was my project. You want the tests project, because it brings all the others with it. And just use the rebuild target.",
  explained: "The path is the project. Yours is the .csproj in the tests folder, and Tab types most of it for you. The target is the word after /t:. The rest can stay.",
};

const oneTest: PastedCommand = {
  command: "mule tests/CustomerLookup.Tests/CustomerLookup.Tests.csproj /t:Test /p:Filter=AddressTests /v:minimal",
  change: "I only cared about the addresses. Run the test class that's red for you, and leave the others out of it.",
  explained: "Filter is a part of a test's name. A red line starts with the name of its class, and that's what goes after the last equals sign.",
};

const readIt: PastedCommand = {
  command: "git diff src/CustomerLookup.Data/AccountRepository.cs",
  change: "That's my file, so it'll show you nothing. Use yours, and read it before you commit. I find something every time.",
  explained: "The path at the end is the file. Leave it out, and you get everything that you changed since the last commit.",
};

const pushIt: PastedCommand = {
  command: "git pull && mule CustomerLookup.sln /t:Build && git push",
  change: "Use the test target before you push. Mine only builds, because there was nothing to test. That's what I told myself.",
  explained: "Each && goes on only if the part before it worked, so a red test never gets pushed. The target is the word after /t:.",
};

/** PC-11: the same on a branch. */
const pushBranch: PastedCommand = {
  command: "git pull origin master && mule CustomerLookup.sln /t:Build && git push -u origin HEAD",
  change: "Use the test target before you push. Mine only builds, because there was nothing to test. That's what I told myself.",
  explained: "Each && goes on only if the part before it worked, so a red test never gets pushed. The target is the word after /t:. HEAD is the branch that you're on, so I never have to type its name.",
};

const readBranch: PastedCommand = {
  command: "git diff origin/master...HEAD src/CustomerLookup.Data/AccountRepository.cs",
  change: "That's one file, and it's mine again. Leave it out, and you see what I see in your pull request.",
  explained: "Three dots mean: what this branch has changed since it left master. HEAD is the branch that you're on. The path at the end is the file.",
};

const likeBuildMule: PastedCommand = {
  command: 'mule CustomerLookup.sln "/t:Clean;Build" /p:Configuration=Debug /v:normal',
  change: "Build Mule does nearly the same. But it builds the release configuration, and it runs the tests target at the end.",
  explained: "The configuration is the word after the equals sign. One more target goes behind another semicolon, inside the quotes. Without the quotes, Rash thinks the line is over.",
};

/**
 * What helps, by the last thing that happened to the player's code. "ticket" is where the ticket's own commands belong.
 * `withRequests`: false on a day from before pull requests (PC-11), where everybody pushes to master.
 */
export const general = (withRequests: boolean): Readonly<Record<Work["code"], readonly (readonly [id: string, command: PastedCommand] | "ticket")[]>> => ({
  "untouched": ["ticket", ["search", search], ["rebuild", rebuild]],
  "did not compile": [["rebuild", rebuild], "ticket", ["search", search]],
  "stopped": [["rebuild", rebuild], "ticket", ["search", search]],
  "tests failed": [["one-test", oneTest], "ticket", ["search", search], ["rebuild", rebuild]],
  "passed": [["read-it", readIt], ["one-test", oneTest]],
  "committed": [withRequests ? ["push-branch", pushBranch] : ["push-it", pushIt]],
  "on a branch": [["read-branch", readBranch], ["like-build-mule", likeBuildMule]],
  "pushed": [["like-build-mule", likeBuildMule]],
  "build failed": [["like-build-mule", likeBuildMule], ["one-test", oneTest], "ticket"],
  "on the test site": ["ticket", ["search", search]],
});
