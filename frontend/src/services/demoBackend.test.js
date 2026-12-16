import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoBackend";

describe("demo applications", () => {
  it("keeps the answers it was sent", async () => {
    const token = (await demoRequest("request.auth.login", { email: "demo@canineconnections.org" })).token;
    await demoRequest("request.application.submit", { dog_id: 5, hours_alone: "4 hours" }, token);
    const { applications } = await demoRequest("request.application.list", { user_id: 1 }, token);
    expect(applications[0]).toMatchObject({ dog_id: 5, dog_name: "Pip", hours_alone: "4 hours" });
  });

  it("keeps the name and email the applicant typed, under the signed-in account", async () => {
    const token = (await demoRequest("request.auth.login", { email: "demo@canineconnections.org" })).token;
    const typed = { full_name: "Maria Lopez", first_name: "Maria", email: "maria@example.com" };
    await demoRequest("request.application.submit", { ...typed, dog_id: "6", user_id: "1" }, token);
    const { applications } = await demoRequest("request.application.list", { user_id: 1 }, token);
    expect(applications[0]).toMatchObject({ ...typed, dog_id: 6, user_id: 1, status: "pending" });
  });
});
