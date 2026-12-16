import { afterEach, describe, expect, it } from "vitest";
import { mediaUrl } from "./externalMedia";
import { resetConsentForTests, setConsent } from "./consent";

afterEach(() => resetConsentForTests());

describe("mediaUrl", () => {
  it("routes known photo hosts through our own server", () => {
    expect(mediaUrl("https://cdn.rescuegroups.org/123/pictures/a.jpg?width=500"))
      .toBe("/media/rescuegroups/123/pictures/a.jpg?width=500");
    expect(mediaUrl("https://images.dog.ceo/breeds/pug/1.jpg")).toBe("/media/dogceo/breeds/pug/1.jpg");
  });

  it("keeps our own files as they are", () => {
    expect(mediaUrl("/assets/dog.jpg")).toBe("/assets/dog.jpg");
  });

  it("holds back other hosts until the visitor allows external media", () => {
    expect(mediaUrl("https://shelter.example/logo.png")).toBeNull();
    setConsent({ media: true });
    expect(mediaUrl("https://shelter.example/logo.png")).toBe("https://shelter.example/logo.png");
    setConsent({ media: false });
    expect(mediaUrl("https://shelter.example/logo.png")).toBeNull();
  });

  it("never loads non-web URLs", () => {
    setConsent({ media: true });
    expect(mediaUrl("javascript:alert(1)")).toBeNull();
    expect(mediaUrl("")).toBeNull();
  });
});
