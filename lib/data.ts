import type { AboutData, ExperienceEntry, Project, SkillGroup } from "@/types";

import aboutData from "@/data/about.json";
import experienceData from "@/data/experience.json";
import projectsData from "@/data/projects.json";
import skillsData from "@/data/skills.json";

export function getAbout(): AboutData {
  return aboutData as AboutData;
}

export function getExperience(): ExperienceEntry[] {
  return experienceData as ExperienceEntry[];
}

export function getProjects(): Project[] {
  return (projectsData as Project[]).map(project =>
    project.link?.startsWith("/storage/")
      ? { ...project, link: process.env.NEXT_PUBLIC_SUPABASE_URL + project.link }
      : project
  ).sort((a, b) => a.order - b.order);
}

export function getSkills(): SkillGroup[] {
  return skillsData as SkillGroup[];
}

export function getFeaturedSkills(): SkillGroup {
  return getSkills().find((s) => s.featured)!;
}

export function getNonFeaturedSkills(): SkillGroup[] {
  return getSkills().filter((s) => !s.featured);
}
