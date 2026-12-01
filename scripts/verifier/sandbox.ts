import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Runner } from "./languages.ts";

export const DEFAULT_IMAGE = "node:24-alpine";
const MAX_OUTPUT_BYTES = 64_000;

export interface SandboxResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export type Exec = (
  command: string,
  args: string[],
  timeoutMs: number,
) => Promise<SandboxResult>;

// No network, no capabilities, a read-only root, and no host environment variables.
export function buildDockerArgs(options: {
  containerName: string;
  codeDirectory: string;
  fileName: string;
  image?: string;
}): string[] {
  return [
    "run",
    "--rm",
    "--name",
    options.containerName,
    "--network",
    "none",
    "--read-only",
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges",
    "--memory",
    "256m",
    "--cpus",
    "1",
    "--pids-limit",
    "64",
    "--user",
    "65534:65534",
    "--tmpfs",
    "/tmp:rw,noexec,size=16m",
    "-v",
    `${options.codeDirectory}:/work:ro`,
    "-w",
    "/work",
    options.image ?? DEFAULT_IMAGE,
    "node",
    options.fileName,
  ];
}

// The docker client needs a few variables. The container gets none of them,
// because docker run does not forward the host environment.
const DOCKER_CLIENT_ENV = ["PATH", "HOME", "DOCKER_HOST", "DOCKER_CONFIG"];

function dockerClientEnv(): NodeJS.ProcessEnv {
  const env: Record<string, string> = {};
  for (const name of DOCKER_CLIENT_ENV) {
    const value = process.env[name];
    if (value) {
      env[name] = value;
    }
  }
  return env as NodeJS.ProcessEnv;
}

const spawnExec: Exec = (command, args, timeoutMs) =>
  new Promise((resolve) => {
    const child = spawn(command, args, { env: dockerClientEnv() });
    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout = (stdout + chunk).slice(0, MAX_OUTPUT_BYTES);
    });
    child.stderr.on("data", (chunk) => {
      stderr = (stderr + chunk).slice(0, MAX_OUTPUT_BYTES);
    });
    child.on("close", (exitCode) => {
      clearTimeout(timer);
      resolve({ exitCode, stdout, stderr, timedOut });
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ exitCode: null, stdout, stderr: error.message, timedOut });
    });
  });

export async function runInSandbox(
  runner: Extract<Runner, { kind: "node" }>,
  code: string,
  options: { timeoutMs?: number; image?: string; exec?: Exec } = {},
): Promise<SandboxResult> {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const exec = options.exec ?? spawnExec;
  const fileName = `main.${runner.extension}`;
  const codeDirectory = await mkdtemp(join(tmpdir(), "devtyping-run-"));
  const containerName = `devtyping-run-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  try {
    await writeFile(join(codeDirectory, fileName), code, { mode: 0o444 });
    const result = await exec(
      "docker",
      buildDockerArgs({
        containerName,
        codeDirectory,
        fileName,
        image: options.image,
      }),
      timeoutMs,
    );
    if (result.timedOut) {
      // Killing the docker client does not stop the container.
      await exec("docker", ["kill", containerName], 5_000);
    }
    return result;
  } finally {
    await rm(codeDirectory, { recursive: true, force: true });
  }
}
