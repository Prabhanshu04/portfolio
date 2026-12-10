import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { ProjectTabs } from "@/components/project-tabs";
import { TokenTester } from "@/components/tester/token-tester";
import { getProject, projects } from "@/content/projects";
import { instructionTokens } from "@/lib/token-estimate";

/** Only projects with a tester get this page (today: Visual Bypass). */
export function generateStaticParams() {
  return projects.filter((p) => p.tester).map((p) => ({ slug: p.slug }));
}

export const metadata: Metadata = {
  title: "Test the UI — Visual Bypass",
  description: "Ask the same health question two ways, on the same model, and see what each one costs in tokens.",
};

export default async function TesterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project?.tester) notFound();
  return (
    <div className="px-3 sm:px-6 lg:px-12">
      <SiteHeader />
      <main className="mx-auto mt-6 w-full max-w-[1184px]">
        <ProjectTabs project={project} active="test" />
        <div className="pt-8">
          <TokenTester instructions={instructionTokens()} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
