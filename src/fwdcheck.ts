export interface Target {
  host: string;
  port: number;
}

export interface CheckResult {
  ok: boolean;
  host: string;
  port: number;
  rttMs: number | null;
  error: string | null;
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
