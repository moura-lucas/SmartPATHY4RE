import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPersonas, getProject, getRequirements } from "@/lib/api";
import { buildPersona, buildProject, buildRequirement } from "@/test/fixtures";
import ExportPage from "./page";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  getProject: vi.fn(),
  getPersonas: vi.fn(),
  getRequirements: vi.fn(),
}));

const notFoundError = new Error("NEXT_NOT_FOUND");
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw notFoundError;
  },
}));

async function renderPage(query: Record<string, string> = {}) {
  render(
    await ExportPage({
      params: Promise.resolve({ id: "project-1" }),
      searchParams: Promise.resolve(query),
    } as never),
  );
}

describe("ExportPage", () => {
  beforeEach(() => {
    vi.mocked(getProject).mockResolvedValue(buildProject());
    vi.mocked(getPersonas).mockResolvedValue([buildPersona()]);
    vi.mocked(getRequirements).mockResolvedValue([
      buildRequirement({ code: "FR1" }),
      buildRequirement({ code: "NFR1" }),
    ]);
  });

  it("shows the export options and the requirement counts (AC15.1)", async () => {
    await renderPage();

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Export");
    expect(screen.getByRole("radio", { name: "Export as PDF" })).toBeInTheDocument();
    expect(screen.getByText("Total Items").nextElementSibling).toHaveTextContent("3");
  });

  it("shows the application and the selected persona", async () => {
    await renderPage();

    const context = within(screen.getByRole("region", { name: "Export context" }));
    expect(context.getByText("CareTrack")).toBeInTheDocument();
    expect(context.getByText("Ana (Age: 34)")).toBeInTheDocument();
    expect(context.getByText("Nurse")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Close" })).toHaveAttribute("href", "/projects/project-1");
  });

  describe("with more than one persona", () => {
    beforeEach(() => {
      vi.mocked(getPersonas).mockResolvedValue([
        buildPersona(),
        buildPersona({ id: "persona-2", name: "Bruno" }),
      ]);
    });

    it("starts with the persona of the requirements screen and goes back to it", async () => {
      await renderPage({ persona: "persona-2" });

      expect(screen.getByRole("checkbox", { name: /Bruno/ })).toBeChecked();
      expect(screen.getByRole("checkbox", { name: /Ana/ })).not.toBeChecked();
      expect(screen.getByRole("link", { name: "Close" })).toHaveAttribute(
        "href",
        "/projects/project-1/requirements?persona=persona-2",
      );
    });

    it.each<Record<string, string>>([{}, { persona: "missing" }])(
      "selects every persona for the query %o (AC15.2)",
      async (query) => {
        await renderPage(query);

        expect(screen.getByRole("checkbox", { name: /Bruno/ })).toBeChecked();
        expect(screen.getByRole("checkbox", { name: /Ana/ })).toBeChecked();
        expect(screen.getByRole("link", { name: "Close" })).toHaveAttribute("href", "/projects/project-1");
      },
    );
  });

  it("does not offer the export without a persona", async () => {
    vi.mocked(getPersonas).mockResolvedValue([]);
    await renderPage();

    expect(screen.getByText("Generate the persona first to export it.")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("is not found when the project does not exist", async () => {
    vi.mocked(getProject).mockResolvedValue(null);
    await expect(renderPage()).rejects.toBe(notFoundError);
  });
});
