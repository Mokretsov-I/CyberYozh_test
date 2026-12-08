import { commentInputSchema, toFieldErrors } from "./schema";

const valid = { name: "Ann Lee", email: "ann@example.com", body: "Great post!" };

describe("commentInputSchema", () => {
  it("accepts and trims valid input", () => {
    expect(
      commentInputSchema.parse({
        name: "  Ann Lee ",
        email: " ann@example.com ",
        body: " Great post! ",
      }),
    ).toEqual(valid);
  });

  it.each([
    ["name", { ...valid, name: "A" }, "Name must be at least 2 characters."],
    ["name", { ...valid, name: "x".repeat(101) }, "Name must be at most 100 characters."],
    ["email", { ...valid, email: "not-an-email" }, "Enter a valid email address."],
    ["body", { ...valid, body: "   hi  " }, "Comment must be at least 5 characters."],
    ["body", { ...valid, body: "x".repeat(2001) }, "Comment must be at most 2000 characters."],
  ] as const)("reports an error for invalid %s", (field, input, message) => {
    const result = commentInputSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(toFieldErrors(result.error!)).toEqual({ [field]: message });
  });

  it("collects one message per field", () => {
    const result = commentInputSchema.safeParse({ name: "", email: "", body: "" });
    expect(Object.keys(toFieldErrors(result.error!)).sort()).toEqual(["body", "email", "name"]);
  });

  it("rejects missing fields and wrong types", () => {
    expect(commentInputSchema.safeParse({}).success).toBe(false);
    expect(commentInputSchema.safeParse({ ...valid, body: 42 }).success).toBe(false);
  });
});
