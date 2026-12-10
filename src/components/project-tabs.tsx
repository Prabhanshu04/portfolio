import type { Project } from "@/content/projects";
import { cn, pad } from "@/lib/utils";

/**
 * "Project | Test the UI" tabs for projects that have a live tester.
 * Plain links (full page loads) so the project pop-up never stays open
 * over the tester page.
 */
export function ProjectTabs({ project, active, className }: { project: Project; active: "project" | "test"; className?: string }) {
  if (!project.tester) return null;
  const tab = (on: boolean) =>
    cn(
      "inline-flex h-11 items-center gap-2 rounded-base border-2 border-border px-4 font-mono text-xs font-bold uppercase tracking-wide transition-all",
      on
        ? "bg-foreground text-white"
        : "bg-secondary-background shadow-shadow hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none",
    );
  return (
    <nav aria-label={`${project.title} views`} className={cn("flex flex-wrap items-center justify-between gap-3", className)}>
      <div className="flex flex-wrap gap-3">
        <a href={`/work/${project.slug}`} aria-current={active === "project" ? "page" : undefined} className={tab(active === "project")}>
          W—{pad(project.number)} · Project
        </a>
        <a href={project.tester.href} aria-current={active === "test" ? "page" : undefined} className={cn(tab(active === "test"), active !== "test" && "bg-main")}>
          {project.tester.label} {active !== "test" && <span aria-hidden>↗</span>}
        </a>
      </div>
      {active === "test" && <p className="font-mono text-xs uppercase tracking-wide">Runs in your browser</p>}
    </nav>
  );
}
