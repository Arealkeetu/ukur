import { redirect } from "next/navigation";

// Signed-out users never reach this (the proxy sends them to /login first),
// so landing on "/" means we're signed in: go straight to Today.
export default function Home() {
  redirect("/today");
}
