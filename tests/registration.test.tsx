import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { registerSchema } from "@/lib/validations/auth";
import { RegisterForm } from "@/components/auth/RegisterForm";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockRegisterAction = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

vi.mock("@/app/auth/actions", () => ({
  registerAction: (...args: unknown[]) => mockRegisterAction(...args),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("registerSchema", () => {
  it("accepts a valid registration payload", () => {
    const result = registerSchema.safeParse({
      fullName: "Asha Verma",
      email: "asha@example.com",
      phone: "+91 9876543210",
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(result.success).toBe(true);
  });

  it("rejects mismatched passwords", () => {
    const result = registerSchema.safeParse({
      fullName: "Asha Verma",
      email: "asha@example.com",
      phone: "9876543210",
      password: "Password123",
      confirmPassword: "DifferentPassword",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.confirmPassword).toContain(
        "Passwords do not match."
      );
    }
  });

  it("rejects passwords shorter than 8 characters", () => {
    const result = registerSchema.safeParse({
      fullName: "Asha Verma",
      email: "asha@example.com",
      phone: "9876543210",
      password: "short",
      confirmPassword: "short",
    });
    expect(result.success).toBe(false);
  });
});

describe("RegisterForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders accessible labels, inputs, and autocomplete attributes", () => {
    render(<RegisterForm />);

    expect(screen.getByLabelText(/full name/i)).toHaveAttribute(
      "autocomplete",
      "name"
    );
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute(
      "autocomplete",
      "email"
    );
    expect(screen.getByLabelText(/phone number/i)).toHaveAttribute(
      "autocomplete",
      "tel"
    );
    expect(screen.getByLabelText(/^password$/i)).toHaveAttribute(
      "autocomplete",
      "new-password"
    );
    expect(screen.getByLabelText(/confirm password/i)).toHaveAttribute(
      "autocomplete",
      "new-password"
    );
  });

  it("shows inline error when passwords do not match and prevents submit", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.type(screen.getByLabelText(/full name/i), "Asha Verma");
    await user.type(screen.getByLabelText(/email address/i), "asha@example.com");
    await user.type(screen.getByLabelText(/phone number/i), "9876543210");
    await user.type(screen.getByLabelText(/^password$/i), "Password123");
    await user.type(screen.getByLabelText(/confirm password/i), "Mismatch123");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      await screen.findByText("Passwords do not match.")
    ).toBeInTheDocument();
    expect(mockRegisterAction).not.toHaveBeenCalled();
  });

  it("submits valid registration data and redirects when session is active", async () => {
    const user = userEvent.setup();
    mockRegisterAction.mockResolvedValueOnce({
      success: true,
      message: "Account created successfully!",
      redirectTo: "/feedback",
    });

    render(<RegisterForm />);

    await user.type(screen.getByLabelText(/full name/i), "Asha Verma");
    await user.type(screen.getByLabelText(/email address/i), "asha@example.com");
    await user.type(screen.getByLabelText(/phone number/i), "9876543210");
    await user.type(screen.getByLabelText(/^password$/i), "Password123");
    await user.type(screen.getByLabelText(/confirm password/i), "Password123");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(mockRegisterAction).toHaveBeenCalledWith({
        fullName: "Asha Verma",
        email: "asha@example.com",
        phone: "9876543210",
        password: "Password123",
        confirmPassword: "Password123",
      });
    });

    expect(mockPush).toHaveBeenCalledWith("/feedback");
  });
});
