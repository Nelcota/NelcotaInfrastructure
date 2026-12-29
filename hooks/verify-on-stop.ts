/* Runs `bun run verify` when Claude finishes a turn. A failure sends Claude back to fix it once.
   If it still fails, the turn ends with a warning, so an error nobody can fix never becomes a loop. */

const PROJECT_ROOT = `${import.meta.dir}/..`;
const VERIFY_TIMEOUT_MS = 120_000;
const MAX_REPORT_CHARS = 6000;

interface VerifyResult {
  passed: boolean;
  timedOut: boolean;
  report: string;
}

interface StopAnswer {
  decision?: "block";
  reason?: string;
  systemMessage?: string;
}

export function wasSentBack(hookInput: unknown): boolean {
  if (typeof hookInput !== "object" || hookInput === null) {
    return false;
  }

  return "stop_hook_active" in hookInput && hookInput.stop_hook_active === true;
}

export function answerFor(result: VerifyResult, sentBack: boolean): StopAnswer | null {
  if (result.passed) {
    return null;
  }

  if (sentBack) {
    return {
      systemMessage:
        "A conferência automática (bun run verify) ainda está falhando. O trabalho não está pronto.",
    };
  }

  const request = result.timedOut
    ? `\`bun run verify\` did not finish in ${VERIFY_TIMEOUT_MS / 1000} seconds, so nothing is proved. Run its parts separately, find the slow one and tell the user.`
    : "`bun run verify` failed. Fix the code, not the rules or the tests. If the failure is not yours to fix, tell the user what fails and why.";

  return {
    decision: "block",
    reason: `${request}\n\n${result.report.slice(-MAX_REPORT_CHARS)}`,
  };
}

async function runVerify(): Promise<VerifyResult> {
  const verify = Bun.spawn([process.execPath, "run", "verify"], {
    cwd: PROJECT_ROOT,
    stdout: "pipe",
    stderr: "pipe",
    timeout: VERIFY_TIMEOUT_MS,
  });
  const [output, problems, exitCode] = await Promise.all([
    new Response(verify.stdout).text(),
    new Response(verify.stderr).text(),
    verify.exited,
  ]);

  return {
    passed: exitCode === 0,
    timedOut: verify.signalCode !== null,
    report: `${output}\n${problems}`.trim(),
  };
}

if (import.meta.main) {
  const hookInput: unknown = await Bun.stdin.json();
  const answer = answerFor(await runVerify(), wasSentBack(hookInput));

  if (answer !== null) {
    process.stdout.write(JSON.stringify(answer));
  }
}
