import type { Metadata } from "next";
import { AccountSignIn } from "../../components/auth-pages";

export const metadata: Metadata = {
  title: "Sign in | JARVIS",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function SignInPage() {
  return <AccountSignIn />;
}
