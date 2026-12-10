import { expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn }));

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getModelsByProvider } from "@/lib/works-best-with";
import { POST } from "@/app/api/prompts/route";
import { GET, PATCH } from "@/app/api/prompts/[id]/route";

function request(path: string, method: string, body?: object) {
  return new NextRequest(`http://localhost${path}`, {
    method,
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
}

it("persists the M4 picker slug when a prompt is created, edited and reopened", async () => {
  const slug = getModelsByProvider().MiniMax.find(({ name }) => name === "MiniMax-M4")?.slug;
  expect(slug).toBe("minimax-m4");
  const user = await db.user.create({
    data: { username: "m4-compatibility", email: "m4-compatibility@example.test", name: "Compatibility test" },
  });
  vi.mocked(auth).mockResolvedValue({ user } as never);

  const created = await POST(request("/api/prompts", "POST", {
    title: "MiniMax compatibility round trip",
    content: "Describe how a new prompt records its supported model.",
    type: "TEXT",
    isPrivate: true,
    tagIds: [],
    bestWithModels: [slug],
  }));
  expect(created.status).toBe(200);
  const { id } = await created.json();
  const path = `/api/prompts/${id}`;
  const params = { params: Promise.resolve({ id }) };
  const saved = () => db.prompt.findUniqueOrThrow({ where: { id }, select: { bestWithModels: true } });
  expect((await saved()).bestWithModels).toEqual(["minimax-m4"]);

  const edited = await PATCH(request(path, "PATCH", { description: "Edited without changing models" }), params);
  expect(edited.status).toBe(200);
  const reopened = await GET(request(path, "GET"), params);
  expect(reopened.status).toBe(200);
  expect((await reopened.json()).bestWithModels).toEqual(["minimax-m4"]);
});
