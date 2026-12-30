import Link from "next/link";

import { Container } from "@/components/layout/container";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

const PLANNED_FEATURES = [
  {
    title: "Collect",
    description: "Add notices, text, screenshots, PDF, Word and PowerPoint files to your private space.",
  },
  {
    title: "Search",
    description: "Find information in your own items and in official department updates, with its source.",
  },
  {
    title: "Act",
    description: "Keep track of deadlines and get reminders before they pass.",
  },
];

export default function HomePage() {
  return (
    <>
      <section className="border-b bg-card">
        <Container className="py-16 sm:py-24">
          <p className="text-sm font-medium text-primary">College knowledge and action assistant</p>
          <h1 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">
            Your college information, organized in one place
          </h1>
          <p className="mt-5 max-w-2xl leading-7 text-muted-foreground">
            Notices, files and dates get scattered across chats, documents and websites. StudentOS is
            being built to bring them together so you can find them and act on them in time.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href="#planned" className={buttonVariants({ size: "lg" })}>
              See what is planned
            </a>
            <Link href="/dashboard" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Try the demo
            </Link>
          </div>
        </Container>
      </section>

      <section id="planned" aria-labelledby="planned-heading">
        <Container className="py-14">
          <h2 id="planned-heading" className="text-2xl font-semibold tracking-tight">
            Planned features
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            StudentOS is in early development. These features are not available yet.
          </p>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {PLANNED_FEATURES.map((feature) => (
              <li key={feature.title}>
                <Card className="h-full">
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </Card>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  );
}
