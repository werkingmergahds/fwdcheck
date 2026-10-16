# fwdcheck

Small TypeScript CLI that checks whether a local TCP forward can reach a remote service and reports the round-trip time.

## Quick start

Requires Node.js 22 or newer.

```sh
node --experimental-strip-types src/fwdcheck.ts localhost:5432 --timeout 2
```

Example output:

```text
localhost:5432 reachable in 3 ms
```

If the port is closed or the timeout expires, the command exits non-zero and prints the error.

## Usage

```text
fwdcheck <host:port> [--timeout <seconds>]
```

The target is a host and port separated by a colon. IPv6 addresses need brackets, for example `[::1]:5432`.

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| `--timeout <seconds>` | `2` | Maximum time to wait for the TCP connection. |
| `--help`, `-h` | | Print usage and exit. |

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | TCP connection completed. |
| `1` | Connection failed or timed out. |
| `2` | Invalid arguments or target. |

## Sample failure

```text
$ node --experimental-strip-types src/fwdcheck.ts localhost:5999 --timeout 0.5
localhost:5999 failed: connect ECONNREFUSED 127.0.0.1:5999
```

## Tests

```sh
npm test
```

The tests use the built-in `node:test` runner and a local TCP server. No npm dependencies are required.
