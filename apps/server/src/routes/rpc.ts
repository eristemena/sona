import type { FastifyInstance } from "fastify";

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

/**
 * One POST route per `WindowSona` method: `{ input }` in, `{ result }` out.
 * Leave `input` out of the schema for methods without an argument.
 */
export function rpc<Input = undefined>(
  app: FastifyInstance,
  method: string,
  input: Schema | null,
  handler: (input: Input) => unknown,
) {
  app.post(
    `/api/${method}`,
    { schema: { body: object(input ? { input } : {}) } },
    async (request) => ({
      result: await handler((request.body as { input: Input }).input),
    }),
  );
}
