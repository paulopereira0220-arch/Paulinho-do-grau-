import { artifactsConfig, type ArtifactConfig, type ArtifactId } from '../data';

export function artifactById(id: string): ArtifactConfig {
  return artifactsConfig.items.find((artifact) => artifact.id === id)!;
}

export const isArtifact = (id: string): id is ArtifactId => artifactsConfig.items.some((one) => one.id === id);
