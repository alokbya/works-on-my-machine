// Real Git commits, made and read with isomorphic-git. Nothing here knows about the game.

import { Buffer } from "buffer";
import git from "isomorphic-git";
import type { CommitId, SourceFiles } from "../../shared/computer.ts";
import type { OwnFiles } from "../../shared/parts.ts";
import { createGitFiles } from "./files.ts";

globalThis.Buffer ??= Buffer; // isomorphic-git expects this part of Node, which browsers do not have.

export interface Author {
  readonly name: string;
  readonly email: string;
  /** Seconds since 1970. */
  readonly timestamp: number;
  /** Minutes behind UTC. */
  readonly timezoneOffset: number;
}

export interface CommitInfo {
  readonly commit: CommitId;
  readonly parents: readonly CommitId[];
  readonly author: Author;
  readonly message: string;
}

export type MergeResult =
  | { readonly kind: "merged"; readonly files: SourceFiles }
  /** `files` holds all files, and Git's conflict markers in the ones that `conflicts` lists. */
  | { readonly kind: "conflicts"; readonly files: SourceFiles; readonly conflicts: readonly string[] };

const gitdir = "/git";

export function createGitObjects(own: Pick<OwnFiles, "names" | "read" | "write" | "remove">) {
  const fs = createGitFiles(own);
  const ready = git.init({ fs, dir: "/", gitdir, defaultBranch: "master" });
  const known = new Map<CommitId, SourceFiles>();

  async function writeTree(files: SourceFiles): Promise<string> {
    const folders = new Map<string, Record<string, string>>();
    const tree: { mode: string; path: string; oid: string; type: "blob" | "tree" }[] = [];
    for (const [name, text] of Object.entries(files)) {
      const slash = name.indexOf("/");
      if (slash < 0) {
        const oid = await git.writeBlob({ fs, gitdir, blob: new TextEncoder().encode(text) });
        tree.push({ mode: "100644", path: name, oid, type: "blob" });
      } else {
        const folder = name.slice(0, slash);
        folders.set(folder, { ...folders.get(folder), [name.slice(slash + 1)]: text });
      }
    }
    for (const [path, contents] of folders) {
      tree.push({ mode: "040000", path, oid: await writeTree(contents), type: "tree" });
    }
    return git.writeTree({ fs, gitdir, tree });
  }

  async function readTree(oid: string, folder = ""): Promise<Record<string, string>> {
    const { tree } = await git.readTree({ fs, gitdir, oid });
    const files: Record<string, string> = {};
    for (const entry of tree) {
      if (entry.type === "tree") {
        Object.assign(files, await readTree(entry.oid, `${folder}${entry.path}/`));
      } else {
        const { blob } = await git.readBlob({ fs, gitdir, oid: entry.oid });
        files[folder + entry.path] = new TextDecoder().decode(blob);
      }
    }
    return files;
  }

  async function filesAt(commit: CommitId): Promise<SourceFiles> {
    await ready;
    let files = known.get(commit);
    if (!files) {
      files = await readTree(commit);
      known.set(commit, files);
    }
    return files;
  }

  return {
    filesAt,

    async commit(files: SourceFiles, parents: readonly CommitId[], message: string, author: Author): Promise<CommitId> {
      await ready;
      const tree = await writeTree(files);
      return git.writeCommit({ fs, gitdir, commit: { tree, parent: [...parents], message: `${message.trim()}\n`, author, committer: author } });
    },

    async log(commit: CommitId, depth = 50): Promise<CommitInfo[]> {
      await ready;
      const entries = await git.log({ fs, gitdir, ref: commit, depth });
      return entries.map(({ oid, commit: { parent, author, message } }) => ({ commit: oid, parents: parent, author, message: message.trim() }));
    },

    /** Whether `commit` contains everything that `older` contains. */
    async contains(commit: CommitId, older: CommitId): Promise<boolean> {
      await ready;
      return commit === older || git.isDescendent({ fs, gitdir, oid: commit, ancestor: older, depth: -1 });
    },

    /** The last commit that both have. */
    async mergeBase(one: CommitId, other: CommitId): Promise<CommitId | undefined> {
      await ready;
      const [base] = await git.findMergeBase({ fs, gitdir, oids: [one, other] }) as CommitId[];
      return base;
    },

    /** Puts two histories together, as `git merge` does. Makes no commit. `names` stand behind the conflict markers. */
    async merge(ours: CommitId, theirs: CommitId, author: Author, names = { ours: "master", theirs: "origin/master" }): Promise<MergeResult> {
      await ready;
      // isomorphic-git merges branches, and writes files with conflicts to a folder. All of this stays in memory.
      const dir = `/merge-${ours}-${theirs}`;
      await fs.promises.unlink(`${gitdir}/index`);
      await git.writeRef({ fs, gitdir, ref: "refs/heads/master", value: ours, force: true });
      await git.writeRef({ fs, gitdir, ref: "refs/remotes/origin/master", value: theirs, force: true });
      try {
        const { oid } = await git.merge({
          fs, dir, gitdir, ours: "master", theirs: "origin/master", abortOnConflict: false, noUpdateBranch: true, fastForward: false, author,
        });
        return { kind: "merged", files: await filesAt(oid!) };
      } catch (error) {
        if (!(error instanceof git.Errors.MergeConflictError)) {
          throw error;
        }
        const conflicts = error.data.filepaths;
        const files = await readFolder(dir);
        for (const path of conflicts) {
          files[path] = files[path]!.replace(/^<{7} master$/gm, () => `<<<<<<< ${names.ours}`).replace(/^>{7} origin\/master$/gm, () => `>>>>>>> ${names.theirs}`);
        }
        return { kind: "conflicts", files, conflicts };
      }
    },
  };

  async function readFolder(folder: string, prefix = ""): Promise<Record<string, string>> {
    const files: Record<string, string> = {};
    for (const name of await fs.promises.readdir(folder)) {
      const path = `${folder}/${name}`;
      if ((await fs.promises.stat(path)).isDirectory()) {
        Object.assign(files, await readFolder(path, `${prefix}${name}/`));
      } else {
        files[prefix + name] = await fs.promises.readFile(path, "utf8") as string;
      }
    }
    return files;
  }
}

export type GitObjects = ReturnType<typeof createGitObjects>;
