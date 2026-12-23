import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import { AxFunctionProcessor } from './functions.js';
import { AxUCPSchemaValidator } from '../ucp/schema.js';
import { validateStringConstraints } from './validators.js';

const cases: [string, string][] = [
  ['^\\p{L}+$', 'café'],
  ['^\\p{L}+$', 'café1'],
  ['^\\p{L}+$', 'p{L}'],
  ['^\\p{L}+$', ''],
  ['^[\\p{L} ]+$', 'Ana López'],
  ['^\\p{Script=Han}+$', '日本'],
  ['^\\u{1F44D}$', '👍'],
  ['^.{1,2}$', '👍👍'],
  ['^..$', '👍'],
  ['^[A-Z0-9]+$', 'ABC'],
  ['^[A-Z0-9]+$', 'abc'],
  ['^[\\w-.]+$', 'a-b.c'],
  ['^a\\_b$', 'a_b'],
  ['(?i)^abc$', 'ABC'],
];
it('probe', async () => {
  for (const [pattern, value] of cases) {
    const run = async (f: () => unknown) => {
      try {
        await f();
        return 'accepted';
      } catch (e) {
        return `refused (${(e as Error).constructor.name})`;
      }
    };
    const tool = await run(() =>
      new AxFunctionProcessor([
        {
          name: 'save',
          description: 'd',
          func: () => 'ok',
          parameters: {
            type: 'object',
            properties: { v: { description: 'v', type: 'string', pattern } },
          },
        },
      ]).execute({ id: '1', name: 'save', args: JSON.stringify({ v: value }) })
    );
    const field = await run(() =>
      validateStringConstraints(value, {
        name: 'v',
        title: 'v',
        type: { name: 'string', isArray: false, pattern },
      })
    );
    const ucp = (schema: object, v: unknown) =>
      run(() =>
        new AxUCPSchemaValidator({
          fetch: async () => Response.json(schema),
          ssrfProtection: { disabled: true },
        }).validate(v, 'https://schemas.example/a.json')
      );
    const ucpValue = await ucp({ type: 'string', pattern }, value);
    const ucpKey = await ucp(
      { type: 'object', patternProperties: { [pattern]: {} }, additionalProperties: false },
      { [value]: 1 }
    );
    appendFileSync(
      '/tmp/probe.txt',
      `${pattern} | ${JSON.stringify(value)} | tool ${tool} | field ${field} | ucp ${ucpValue} | ucp key ${ucpKey}\n`
    );
  }
});
