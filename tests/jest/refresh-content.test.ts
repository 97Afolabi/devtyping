import { revalidatePath } from "next/cache";
import { refreshContentPages } from "../../src/lib/server/refresh-content";

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

describe("refreshContentPages", () => {
  beforeEach(() => jest.clearAllMocks());

  it("refreshes every prebuilt page", () => {
    refreshContentPages();
    expect(revalidatePath).toHaveBeenCalledTimes(5);
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith("/attribution");
    expect(revalidatePath).toHaveBeenCalledWith("/review");
    expect(revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
    expect(revalidatePath).toHaveBeenCalledWith("/llms.txt");
  });

  it("does not throw when a refresh fails", () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    (revalidatePath as jest.Mock).mockImplementation(() => {
      throw new Error("no request scope");
    });
    expect(() => refreshContentPages()).not.toThrow();
    expect(spy).toHaveBeenCalledTimes(5);
    spy.mockRestore();
  });
});
