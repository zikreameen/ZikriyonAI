import ProjectsPanel from '@/components/legacy/ProjectsPanel';

export const metadata = { title: 'Projects' };
export const dynamic = 'force-dynamic';

export default function ProjectsPage() {
  return <ProjectsPanel />;
}
