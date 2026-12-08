import { parseEnv } from "./env";

describe("parseEnv", () => {
  it("applies defaults", () => {
    expect(parseEnv({})).toEqual({
      JSONPLACEHOLDER_API_URL: "https://jsonplaceholder.typicode.com",
      SITE_URL: "http://localhost:3000",
    });
  });

  it("treats empty strings as unset", () => {
    expect(parseEnv({ SITE_URL: "" }).SITE_URL).toBe("http://localhost:3000");
  });

  it("strips trailing slashes", () => {
    expect(parseEnv({ SITE_URL: "https://example.com///" }).SITE_URL).toBe("https://example.com");
  });

  it("fails fast on invalid URLs", () => {
    expect(() => parseEnv({ JSONPLACEHOLDER_API_URL: "not a url" })).toThrow(
      /Invalid environment variables/,
    );
  });
});
