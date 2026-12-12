import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "@/components/auth/LoginForm";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockLoginAction = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

vi.mock("@/app/auth/actions", () => ({
  loginAction: (...args: unknown[]) => mockLoginAction(...args),
}));

describe("LoginForm auth flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("submits credentials and redirects on success", async () => {
    const user = userEvent.setup();
    mockLoginAction.mockResolvedValueOnce({
      ok: true,
      data: { redirectTo: "/citizen", role: "citizen" },
    });

    render(<LoginForm />);

    await user.type(screen.getByLabelText(/email/i), "ananya@bengaluru.in");
    await user.type(screen.getByLabelText(/password/i), "Secret123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(mockLoginAction).toHaveBeenCalledWith(
        { email: "ananya@bengaluru.in", password: "Secret123!" },
        undefined
      );
      expect(mockPush).toHaveBeenCalledWith("/citizen");
    });
  });

  it("displays server error when login fails", async () => {
    const user = userEvent.setup();
    mockLoginAction.mockResolvedValueOnce({
      ok: false,
      error: "Invalid login credentials",
    });

    render(<LoginForm />);

    await user.type(screen.getByLabelText(/email/i), "ananya@bengaluru.in");
    await user.type(screen.getByLabelText(/password/i), "WrongPass!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid login credentials"
    );
  });
});
