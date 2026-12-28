const GIT_TIMEOUT_MS = 60_000;

interface GitResult {
  succeeded: boolean;
  output: string;
  problems: string;
}

export async function tryGit(folder: string, args: string[], input = ""): Promise<GitResult> {
  const git = Bun.spawn(["git", "-C", folder, "--literal-pathspecs", ...args], {
    stdin: new Blob([input]),
    stdout: "pipe",
    stderr: "pipe",
    timeout: GIT_TIMEOUT_MS,
  });
  const [output, problems, exitCode] = await Promise.all([
    new Response(git.stdout).text(),
    new Response(git.stderr).text(),
    git.exited,
  ]);

  return { succeeded: exitCode === 0, output, problems };
}

export async function runGit(folder: string, args: string[], input = ""): Promise<string> {
  const { succeeded, output, problems } = await tryGit(folder, args, input);

  if (!succeeded) {
    throw new Error(`git ${args[0] ?? ""}: ${problems.trim()}`);
  }

  return output;
}

/** For the Git commands that list files with -z, which keeps any file name intact. */
export async function listWithGit(folder: string, args: string[]): Promise<string[]> {
  const output = await runGit(folder, args);

  return output.split("\0").filter((file) => file !== "");
}
