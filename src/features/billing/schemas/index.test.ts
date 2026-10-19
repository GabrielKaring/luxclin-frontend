import { cancelSubscriptionSchema } from ".";

describe("cancelSubscriptionSchema", () => {
  it.each([
    { caso: "aceita o comentário de 1000 caracteres", comment: "a".repeat(1000) },
    { caso: "conta o limite de 1000 caracteres depois de aparar os espaços", comment: `  ${"a".repeat(1000)}  ` },
  ])("$caso", ({ comment }) => {
    const result = cancelSubscriptionSchema.safeParse({ reason: "other", comment });

    expect(result.success ? [] : result.error.issues.map((issue) => issue.message)).toEqual([]);
  });
});
