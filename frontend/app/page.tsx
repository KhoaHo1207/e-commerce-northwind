import { SignInButton, SignUpButton } from "@clerk/nextjs";

export default function Home() {
  return (
    <main>
      <SignInButton mode="modal" />
      <SignUpButton mode="modal" />
    </main>
  );
}
