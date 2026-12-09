import { Writable } from 'node:stream';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { REDACTED_PATHS } from './logger';

describe('logger', () => {
  it('censors credentials in request and response headers', () => {
    const lines: string[] = [];
    const sink = new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const log = pino({ redact: { paths: REDACTED_PATHS, censor: '[redacted]' } }, sink);

    log.info({
      req: { headers: { cookie: 'session=SECRET1', authorization: 'Bearer SECRET2', 'user-agent': 'test' } },
      res: { headers: { 'set-cookie': 'session=SECRET3; HttpOnly' } },
    });

    const line = lines.join('');
    expect(line).not.toMatch(/SECRET/);
    expect(line).toContain('[redacted]');
    expect(line).toContain('"user-agent":"test"');
  });
});
