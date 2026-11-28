import { redirect } from "next/navigation";

export default function SharePage() {
  redirect("/log?shared=1");
}
