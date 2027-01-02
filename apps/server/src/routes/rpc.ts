import type { FastifyInstance } from "fastify";

import type { AskedLanguage } from "@sona/domain/content/meaning-language";

export type Schema = Record<string, unknown>;

export const text = (maxLength = 10_000): Schema => ({
  type: "string",
  maxLength,
});
export const id: Schema = { type: "string", minLength: 1, maxLength: 1_000 };
export const integer: Schema = { type: "integer" };
export const number: Schema = { type: "number" };
export const boolean: Schema = { type: "boolean" };
export const oneOf = (...values: Array<string | number | boolean>): Schema => ({
  enum: values,
});
export const nullable = (schema: Schema): Schema => ({
  anyOf: [schema, { type: "null" }],
});
export const list = (items: Schema, maxItems = 1_000): Schema => ({
  type: "array",
  items,
  maxItems,
});
export const object = (
  properties: Record<string, Schema>,
  optional: string[] = [],
): Schema => ({
  type: "object",
  additionalProperties: false,
  properties,
  required: Object.keys(properties).filter((key) => !optional.includes(key)),
});

/** The language of a page. A page from before Indonesian does not say it, so it is always optional there. */
export const meaningLanguage = oneOf("en", "id");
export const askedLanguage = oneOf("en", "id", "chosen");

/** A method with only the language. A page from before Indonesian leaves it out. */
export function rpcWithLanguage(
  app: FastifyInstance,
  method: string,
  handler: (language: AskedLanguage | undefined) => unknown,
) {
  app.post(
    `/api/${method}`,
    { schema: { body: object({ input: object({ language: askedLanguage }) }, ["input"]) } },
    async (request) => ({
      result: await handler((request.body as { input?: { language: AskedLanguage } }).input?.language),
    }),
  );
}

/**
 * One POST route per `WindowSona` method: `{ input }` in, `{ result }` out.
 * Leave `input` out of the schema for methods without an argument.
 */
export function rpc<Input = undefined>(
  app: FastifyInstance,
  method: string,
  input: Schema | null,
  handler: (input: Input) => unknown,
  /** With it, no other field can go out. */
  result?: Schema,
) {
  app.post(
    `/api/${method}`,
    {
      schema: {
        body: object(input ? { input } : {}),
        ...(result && { response: { 200: object({ result }) } }),
      },
    },
    async (request) => ({
      result: await handler((request.body as { input: Input }).input),
    }),
  );
}
