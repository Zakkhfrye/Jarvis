import type { Metadata } from "next";
import { ResetPassword } from "../../components/auth-pages";

export const metadata: Metadata = {
  title: "Reset password | JARVIS",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const { link } = await searchParams;
  return <ResetPassword link={link === "ready" || link === "invalid" ? link : null} />;
}
