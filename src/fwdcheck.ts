import * as net from 'node:net';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

export interface Target {
  host: string;
  port: number;
}

export interface CheckOptions {
  timeoutMs: number;
}

export interface CheckResult {
  ok: boolean;
  host: string;
  port: number;
  rttMs: number | null;
  error: string | null;
}

export interface CliArgs {
  target: Target;
  timeoutMs: number;
}

export const USAGE = 'Usage: fwdcheck <host:port> [--timeout <seconds>]';

export class HelpRequestedError extends Error {
  constructor() {
    super(USAGE);
    this.name = 'HelpRequestedError';
  }
}

export function parseTarget(input: string): Target {
  const value = input.trim();
  if (!value) {
    throw new Error('target is required');
  }

  let host: string;
  let portText: string;

  if (value.startsWith('[')) {
    const end = value.indexOf(']');
    if (end < 0) {
      throw new Error('missing closing bracket in target');
    }
    host = value.slice(1, end);
    if (value[end + 1] !== ':') {
      throw new Error('port is required after IPv6 host');
    }
    portText = value.slice(end + 2);
  } else {
    const colon = value.lastIndexOf(':');
    if (colon <= 0) {
      throw new Error('target must be host:port');
    }
    host = value.slice(0, colon);
    portText = value.slice(colon + 1);
  }

  if (!host) {
    throw new Error('host is required');
  }

  const port = Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('port must be an integer from 1 to 65535');
  }

  return { host, port };
}

export function parseTimeout(value: string | undefined): number {
  if (value === undefined) {
    return 2000;
  }
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error('timeout must be a positive number of seconds');
  }
  const milliseconds = Math.round(seconds * 1000);
  if (milliseconds < 1) {
    throw new Error('timeout must be at least 1 ms');
  }
  return milliseconds;
}

export function formatResult(result: CheckResult): string {
  const address = `${result.host}:${result.port}`;
  if (result.ok) {
    return `${address} reachable in ${result.rttMs} ms`;
  }
  return `${address} failed: ${result.error}`;
}

export function checkForward(target: Target, options: CheckOptions): Promise<CheckResult> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const socket = net.createConnection({ host: target.host, port: target.port });

    const finish = (result: CheckResult): void => {
      if (settled) {
        return;
      }
      settled = true;
      if (timer !== null) {
        clearTimeout(timer);
      }
      socket.destroy();
      resolve(result);
    };

    timer = setTimeout(() => {
      finish({
        ok: false,
        host: target.host,
        port: target.port,
        rttMs: null,
        error: `timeout after ${options.timeoutMs} ms`,
      });
    }, options.timeoutMs);

    socket.once('connect', () => {
      finish({
        ok: true,
        host: target.host,
        port: target.port,
        rttMs: Date.now() - startedAt,
        error: null,
      });
    });

    socket.once('error', (error: Error) => {
      finish({
        ok: false,
        host: target.host,
        port: target.port,
        rttMs: null,
        error: error.message,
      });
    });
  });
}

export function parseArgs(argv: string[]): CliArgs {
  let timeoutValue: string | undefined;
  const positional: string[] = [];

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--timeout') {
      const next = argv[index + 1];
      if (next === undefined) {
        throw new Error('--timeout requires a value');
      }
      timeoutValue = next;
      index += 1;
    } else if (arg.startsWith('--timeout=')) {
      timeoutValue = arg.slice('--timeout='.length);
    } else if (arg === '--help' || arg === '-h') {
      throw new HelpRequestedError();
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      positional.push(arg);
    }
  }

  if (positional.length !== 1) {
    throw new Error('exactly one target is required');
  }

  return {
    target: parseTarget(positional[0]),
    timeoutMs: parseTimeout(timeoutValue),
  };
}

export async function main(argv: string[]): Promise<number> {
  try {
    const args = parseArgs(argv);
    const result = await checkForward(args.target, { timeoutMs: args.timeoutMs });
    console.log(formatResult(result));
    return result.ok ? 0 : 1;
  } catch (error) {
    if (error instanceof HelpRequestedError) {
      console.log(USAGE);
      return 0;
    }
    if (error instanceof Error) {
      console.error(`fwdcheck: ${error.message}`);
    } else {
      console.error('fwdcheck: unknown error');
    }
    return 2;
  }
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  }).catch(() => {
    process.exitCode = 2;
  });
}
