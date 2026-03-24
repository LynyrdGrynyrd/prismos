'use client';

import { Search } from 'lucide-react';
import { useFilteredProjects } from '@/hooks/use-filtered-projects';
import { ProjectCard } from './project-card';

export function GridView({ onProjectClick }: { onProjectClick: (id: string) => void }) {
  const filteredProjects = useFilteredProjects();

  if (filteredProjects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
        <Search className="h-10 w-10 mb-3" />
        <p className="text-sm font-medium">No projects match your filters</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {filteredProjects.map((project) => (
        <ProjectCard key={project.id} project={project} onClick={onProjectClick} />
      ))}
    </div>
  );
}
