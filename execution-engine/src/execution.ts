import crypto from "node:crypto";
import path from "node:path";
import type { Readable } from "node:stream";
import Dockerode from "dockerode";
import tar from "tar-stream";
import type {
  BatchExecutionPayload,
  BatchExecutionResult,
  ExecutionFile,
  ExecutionPayload,
  ExecutionResult,
  SUPPORTED_LANGUAGES,
} from "@debugLabs/shared";

const docker = new Dockerode({ socketPath: "/var/run/docker.sock" });

export const WORKSPACE_DIR = "/tmp/workspace";
export const MIN_TIMEOUT_MS = 1_000;
const EXECUTION_TIMEOUT_MS = 10_000;
export const MAX_TIMEOUT_MS = 60_000;
const MAX_OUTPUT_SIZE = 1024 * 1024;
const MAX_WORKSPACE_FILES = 500;
const MAX_WORKSPACE_SIZE_BYTES = 5 * 1024 * 1024;

const CONTAINER_MEMORY_BYTES = 512 * 1024 * 1024;
const CONTAINER_CPU_QUOTA = 100_000;
const CONTAINER_PIDS_LIMIT = 128;

const LANGUAGE_IMAGES: Record<SUPPORTED_LANGUAGES, string> = {
  javascript: "node:24-slim",
  python: "python:3.12-slim",
  java: "eclipse-temurin:21-jdk",
  cpp: "gcc:14",
  c: "gcc:14",
  csharp: "mcr.microsoft.com/dotnet/sdk:8.0-alpine",
};

const DEFAULT_ENTRYPOINTS: Record<SUPPORTED_LANGUAGES, string> = {
  javascript: "index.js",
  python: "main.py",
  java: "Main.java",
  cpp: "main.cpp",
  c: "main.c",
  csharp: "Program.cs",
};

export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

export function sanitizeRelativePath(rawPath: string): string {
  if (!rawPath || rawPath.includes("\0") || rawPath.includes("\\")) {
    throw new Error(`Invalid file path: "${rawPath}"`);
  }
  const normalized = path.posix.normalize(rawPath).replace(/^\/+/, "");
  if (
    !normalized ||
    normalized === "." ||
    normalized === ".." ||
    normalized.startsWith("../")
  ) {
    throw new Error(`Invalid file path: "${rawPath}"`);
  }
  return normalized;
}

export function clampTimeoutMs(
  requested?: number,
  fallback = EXECUTION_TIMEOUT_MS
): number {
  const base =
    typeof requested === "number" && Number.isFinite(requested)
      ? requested
      : fallback;
  return Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, Math.floor(base)));
}

export async function createWorkspaceArchive(files: readonly ExecutionFile[]): Promise<Buffer> {
  if (files.length > MAX_WORKSPACE_FILES) {
    throw new Error(`Workspace exceeds max file count (${MAX_WORKSPACE_FILES})`);
  }

  const pack = tar.pack();
  const createdDirs = new Set<string>(["workspace"]);
  const seenFiles = new Set<string>();
  let totalBytes = 0;

  pack.entry({
    name: "workspace",
    type: "directory",
    uid: 1000,
    gid: 1000,
    mode: 0o755,
  });

  for (const file of files) {
    const entryPath = sanitizeRelativePath(file.path);
    if (seenFiles.has(entryPath)) {
      throw new Error(`Duplicate file path: "${entryPath}"`);
    }
    seenFiles.add(entryPath);

    totalBytes += Buffer.byteLength(file.content, "utf-8");
    if (totalBytes > MAX_WORKSPACE_SIZE_BYTES) {
      throw new Error(`Workspace exceeds max size (${MAX_WORKSPACE_SIZE_BYTES} bytes)`);
    }

    const fullEntryPath = `workspace/${entryPath}`;
    const parts = fullEntryPath.split("/");
    for (let i = 1; i < parts.length; i++) {
      const dirPath = parts.slice(0, i).join("/");
      if (!createdDirs.has(dirPath)) {
        createdDirs.add(dirPath);
        pack.entry({
          name: dirPath,
          type: "directory",
          uid: 1000,
          gid: 1000,
          mode: 0o755,
        });
      }
    }

    pack.entry(
      {
        name: fullEntryPath,
        uid: 1000,
        gid: 1000,
        mode: 0o644,
      },
      file.content
    );
  }

  pack.finalize();

  const chunks: Buffer[] = [];
  for await (const chunk of pack) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
  }

  return Buffer.concat(chunks);
}

const STREAM_HEADER_SIZE = 8;
const STREAM_TYPE_STDERR = 2;

export function demuxDockerStream(buffer: Buffer): { stdout: string; stderr: string } {
  const stdoutChunks: Buffer[] = [];
  const stderrChunks: Buffer[] = [];
  let offset = 0;

  while (offset + STREAM_HEADER_SIZE <= buffer.length) {
    const streamType = buffer[offset];
    const payloadLength = buffer.readUInt32BE(offset + 4);
    const payloadStart = offset + STREAM_HEADER_SIZE;
    const payloadEnd = payloadStart + payloadLength;

    if (streamType === undefined || streamType > STREAM_TYPE_STDERR || payloadEnd > buffer.length) {
      stdoutChunks.push(buffer.subarray(offset));
      return {
        stdout: Buffer.concat(stdoutChunks).toString("utf-8"),
        stderr: Buffer.concat(stderrChunks).toString("utf-8"),
      };
    }

    const payload = buffer.subarray(payloadStart, payloadEnd);
    (streamType === STREAM_TYPE_STDERR ? stderrChunks : stdoutChunks).push(payload);
    offset = payloadEnd;
  }

  if (offset < buffer.length) {
    stdoutChunks.push(buffer.subarray(offset));
  }

  return {
    stdout: Buffer.concat(stdoutChunks).toString("utf-8"),
    stderr: Buffer.concat(stderrChunks).toString("utf-8"),
  };
}

// Reads a Docker log stream into a capped buffer so log floods cannot OOM the engine.
async function readCappedStream(stream: Readable, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  return await new Promise((resolve, reject) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(Buffer.concat(chunks));
    };

    stream.on("data", (chunk: Buffer | string) => {
      if (done) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      const remaining = maxBytes - totalBytes;
      if (remaining <= 0) {
        stream.destroy();
        finish();
        return;
      }
      const slice = buf.length > remaining ? buf.subarray(0, remaining) : buf;
      chunks.push(slice);
      totalBytes += slice.length;
      if (totalBytes >= maxBytes) {
        stream.destroy();
        finish();
      }
    });
    stream.once("end", finish);
    stream.once("close", finish);
    stream.once("error", (err) => {
      if (done) return;
      done = true;
      reject(err);
    });
  });
}

const activePulls = new Map<string, Promise<void>>();

export const ensureImageExists = async (image: string): Promise<void> => {
  try {
    await docker.getImage(image).inspect();
    return;
  } catch {
    // Image not present locally; pull below
  }

  let pullPromise = activePulls.get(image);
  if (!pullPromise) {
    pullPromise = (async () => {
      console.log(`[execution engine] Pulling ${image}...`);
      const stream = await docker.pull(image);
      await new Promise((resolve, reject) => {
        docker.modem.followProgress(stream, (err, res) => {
          if (err) reject(err);
          else resolve(res);
        });
      });
      console.log(`[execution engine] Pulled ${image} successfully.`);
    })().finally(() => {
      activePulls.delete(image);
    });

    activePulls.set(image, pullPromise);
  }

  await pullPromise;
};

export function resolveRunCommand(payload: ExecutionPayload, entrypoint: string): string[] {
  if (payload.command) {
    return ["sh", "-c", payload.command];
  }

  const safeEntrypoint = sanitizeRelativePath(entrypoint);
  const fullEntrypoint = `${WORKSPACE_DIR}/${safeEntrypoint}`;
  const dir = shellQuote(WORKSPACE_DIR);

  switch (payload.language) {
    case "javascript":
      return ["node", fullEntrypoint];
    case "python":
      return ["python3", fullEntrypoint];
    case "cpp":
      return [
        "sh",
        "-c",
        `rm -rf /tmp/out && mkdir -p /tmp/out && find ${dir} -type f -name '*.cpp' -exec g++ -O2 -o /tmp/out/main {} + && /tmp/out/main`,
      ];
    case "c":
      return [
        "sh",
        "-c",
        `rm -rf /tmp/out && mkdir -p /tmp/out && find ${dir} -type f -name '*.c' -exec gcc -O2 -o /tmp/out/main {} + && /tmp/out/main`,
      ];
    case "java": {
      const mainClass = safeEntrypoint.replace(/\.java$/, "").replace(/\//g, ".");
      return [
        "sh",
        "-c",
        `rm -rf /tmp/out && mkdir -p /tmp/out && find ${dir} -type f -name '*.java' -exec javac -d /tmp/out {} + && java -cp /tmp/out ${shellQuote(mainClass)}`,
      ];
    }
    case "csharp":
      return [
        "sh",
        "-c",
        `dotnet build ${dir} -c Release --nologo -v q && dotnet run --no-build --project ${dir} -c Release`,
      ];
    default:
      throw new Error(`Unsupported language: ${String(payload.language)}`);
  }
}

export async function executeCode(
  payload: ExecutionPayload,
  timeoutMs?: number
): Promise<ExecutionResult> {
  const { language, stdin } = payload;
  const effectiveTimeoutMs =
    timeoutMs !== undefined
      ? Math.max(MIN_TIMEOUT_MS, Math.floor(timeoutMs))
      : clampTimeoutMs(payload.timeoutMs, EXECUTION_TIMEOUT_MS);

  const entrypoint = payload.entrypoint || DEFAULT_ENTRYPOINTS[language];
  const files: ExecutionFile[] =
    payload.files && payload.files.length > 0
      ? payload.files
      : [{ path: entrypoint, content: payload.code ?? "" }];

  const image = LANGUAGE_IMAGES[language];
  const hasStdin = stdin !== undefined;

  let status: "Completed" | "Failed" = "Failed";
  let stdoutResult = "";
  let stderrResult = "";
  let executionTime = 0;
  let memoryUsage = 0;
  let exitCode: number | null = null;
  let container: Dockerode.Container | undefined;

  try {
    if (!image) throw new Error(`Unsupported language: ${language}`);
    await ensureImageExists(image);

    const archive = await createWorkspaceArchive(files);
    const cmd = resolveRunCommand(payload, entrypoint);

    container = await docker.createContainer({
      Image: image,
      User: "1000:1000",
      WorkingDir: WORKSPACE_DIR,
      Env: [
        "NODE_PATH=/tmp/workspace/node_modules",
        "PORT=3000",
        "PYTHONPATH=/tmp/workspace",
      ],
      HostConfig: {
        Runtime: "runc",
        Memory: CONTAINER_MEMORY_BYTES,
        MemorySwap: CONTAINER_MEMORY_BYTES,
        CpuQuota: CONTAINER_CPU_QUOTA,
        PidsLimit: CONTAINER_PIDS_LIMIT,
      },
      NetworkDisabled: true,
      StopTimeout: Math.ceil(effectiveTimeoutMs / 1000),
      Cmd: cmd,
      AttachStdin: hasStdin,
      OpenStdin: hasStdin,
      StdinOnce: hasStdin,
    });

    await container.putArchive(archive, { path: "/tmp" });

    let stdinStream: NodeJS.ReadWriteStream | undefined;
    if (hasStdin) {
      stdinStream = await container.attach({
        stream: true,
        stdin: true,
        hijack: true,
      });
      stdinStream.on("error", () => {});
    }

    const startTime = performance.now();
    await container.start();

    if (stdinStream) {
      if (stdin && stdin.length > 0) {
        stdinStream.write(stdin);
      }
      stdinStream.end();
    }

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const waitResult = await Promise.race([
        container.wait(),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => {
            void container?.kill().catch(() => {});
            reject(new Error(`Execution timed out after ${effectiveTimeoutMs}ms`));
          }, effectiveTimeoutMs);
        }),
      ]);

      exitCode = waitResult.StatusCode;
      executionTime = performance.now() - startTime;
      status = exitCode === 0 ? "Completed" : "Failed";
    } catch (waitError) {
      executionTime = performance.now() - startTime;
      throw waitError;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }

    try {
      const stats = await container.stats({ stream: false });
      memoryUsage = stats.memory_stats?.max_usage ?? stats.memory_stats?.usage ?? 0;
    } catch {
      memoryUsage = 0;
    }

    const logStream = (await container.logs({
      stdout: true,
      stderr: true,
      follow: true,
    })) as unknown as Readable | Buffer;

    const rawLogs = Buffer.isBuffer(logStream)
      ? logStream
      : await readCappedStream(logStream, MAX_OUTPUT_SIZE * 2);

    const demuxed = demuxDockerStream(rawLogs);
    stdoutResult = demuxed.stdout.slice(0, MAX_OUTPUT_SIZE);
    stderrResult = demuxed.stderr.slice(0, MAX_OUTPUT_SIZE);
  } catch (error) {
    status = "Failed";
    stderrResult = error instanceof Error ? error.message : "Unknown error";
  } finally {
    if (container) {
      await container.remove({ force: true }).catch(() => {});
    }
  }

  return {
    status,
    stdout: stdoutResult,
    error: stderrResult,
    executionTime,
    memoryUsed: memoryUsage,
    exitCode,
  };
}

function getCompileCommand(language: SUPPORTED_LANGUAGES): string | null {
  const dir = shellQuote(WORKSPACE_DIR);
  switch (language) {
    case "cpp":
      return `mkdir -p /tmp/out && find ${dir} -maxdepth 1 -type f -name '*.cpp' -exec g++ -O2 -o /tmp/out/main {} +`;
    case "c":
      return `mkdir -p /tmp/out && find ${dir} -maxdepth 1 -type f -name '*.c' -exec gcc -O2 -o /tmp/out/main {} +`;
    case "java":
      return `mkdir -p /tmp/out && find ${dir} -maxdepth 1 -type f -name '*.java' -exec javac -d /tmp/out {} +`;
    case "csharp":
      return `dotnet build ${dir} -c Release --nologo -v q`;
    default:
      return null;
  }
}

function getSingleRunCommand(language: SUPPORTED_LANGUAGES, entrypoint: string): string {
  const safe = sanitizeRelativePath(entrypoint);
  const full = shellQuote(`${WORKSPACE_DIR}/${safe}`);
  switch (language) {
    case "javascript":
      return `node ${full}`;
    case "python":
      return `python3 ${full}`;
    case "cpp":
    case "c":
      return `/tmp/out/main`;
    case "java":
      return `java -cp /tmp/out ${shellQuote(safe.replace(/\.java$/, "").replace(/\//g, "."))}`;
    case "csharp":
      return `dotnet run --no-build --project ${shellQuote(WORKSPACE_DIR)} -c Release`;
    default:
      throw new Error(`Unsupported language: ${String(language)}`);
  }
}

// Runs all test cases in one container: compiles once, loops over inputs, and splits outputs by marker.
export async function executeBatch(payload: BatchExecutionPayload): Promise<BatchExecutionResult> {
  const { language, cases } = payload;
  if (!Array.isArray(cases) || cases.length === 0) {
    throw new Error("Batch execution requires at least one test case");
  }

  const entrypoint = payload.entrypoint || DEFAULT_ENTRYPOINTS[language];
  const userFiles: ExecutionFile[] =
    payload.files && payload.files.length > 0
      ? payload.files
      : [{ path: entrypoint, content: payload.code ?? "" }];

  const token = `__DL_${crypto.randomUUID()}__`;
  const compileCmd = getCompileCommand(language);
  const runCmd = getSingleRunCommand(language, entrypoint);

  const scriptLines = ["#!/bin/sh"];
  if (compileCmd) {
    scriptLines.push(
      `if ! (${compileCmd}) >/tmp/c.out 2>/tmp/c.err; then`,
      `  echo "${token}:COMPILE_ERROR"`,
      `  cat /tmp/c.err /tmp/c.out`,
      `  exit 0`,
      `fi`
    );
  }

  cases.forEach((c, i) => {
    const secs = Math.max(1, Math.ceil((c.timeLimitMs ?? EXECUTION_TIMEOUT_MS) / 1000));
    scriptLines.push(
      `t0=$(date +%s%3N | grep -E '^[0-9]+$' || echo 0)`,
      `timeout ${secs} ${runCmd} < ${shellQuote(`${WORKSPACE_DIR}/__in_${i}`)} >/tmp/o_${i} 2>/tmp/e_${i}`,
      `rc=$?`,
      `t1=$(date +%s%3N | grep -E '^[0-9]+$' || echo 0)`,
      `echo "${token}:CASE:${i}:$rc:$((t1 - t0))"`,
      `cat /tmp/o_${i}`,
      `echo ""`,
      `echo "${token}:ERR:${i}"`,
      `cat /tmp/e_${i}`,
      `echo ""`,
      `echo "${token}:END:${i}"`
    );
  });

  const inputFiles: ExecutionFile[] = cases.map((c, i) => ({
    path: `__in_${i}`,
    content: c.stdin ?? "",
  }));

  const totalTimeoutMs = Math.max(
    30_000,
    cases.reduce((sum, c) => sum + (c.timeLimitMs ?? EXECUTION_TIMEOUT_MS), 15_000)
  );

  const res = await executeCode(
    {
      language,
      files: [...userFiles, { path: "__batch.sh", content: scriptLines.join("\n") + "\n" }, ...inputFiles],
      command: `sh ${shellQuote(`${WORKSPACE_DIR}/__batch.sh`)}`,
    },
    totalTimeoutMs
  );

  if (res.stdout.includes(`${token}:COMPILE_ERROR`)) {
    const compileError = res.stdout.split(`${token}:COMPILE_ERROR`)[1]?.trim() || res.error || "Compilation failed";
    return {
      compileError,
      results: cases.map((c) => ({
        id: c.id,
        status: "Failed",
        stdout: "",
        error: compileError,
        executionTime: 0,
        memoryUsed: res.memoryUsed,
        exitCode: 1,
      })),
    };
  }

  const results = cases.map((c, i) => {
    const section = res.stdout.split(`${token}:CASE:${i}:`)[1]?.split(`${token}:END:${i}`)[0];
    if (!section) {
      return {
        id: c.id,
        status: "Failed" as const,
        stdout: "",
        error: res.error || "Execution failed",
        executionTime: 0,
        memoryUsed: res.memoryUsed,
        exitCode: res.exitCode ?? 1,
      };
    }

    const firstNewline = section.indexOf("\n");
    const [rcStr, durStr] = section.slice(0, firstNewline).split(":");
    const rc = Number.parseInt(rcStr ?? "1", 10);
    const dur = Number.parseFloat(durStr ?? "0");
    const body = section.slice(firstNewline + 1);
    const [rawOut = "", rawErr = ""] = body.split(`${token}:ERR:${i}\n`);
    const stdout = rawOut.endsWith("\n") ? rawOut.slice(0, -1) : rawOut;
    let error = rawErr.endsWith("\n") ? rawErr.slice(0, -1) : rawErr;

    if (rc === 124 || rc === 143) {
      const msg = `Execution timed out after ${c.timeLimitMs ?? EXECUTION_TIMEOUT_MS}ms`;
      error = error ? `${msg}\n${error}` : msg;
    }

    return {
      id: c.id,
      status: rc === 0 ? ("Completed" as const) : ("Failed" as const),
      stdout: stdout.slice(0, MAX_OUTPUT_SIZE),
      error: error.slice(0, MAX_OUTPUT_SIZE),
      executionTime: Number.isFinite(dur) ? dur : 0,
      memoryUsed: res.memoryUsed,
      exitCode: Number.isFinite(rc) ? rc : null,
    };
  });

  return { results };
}
