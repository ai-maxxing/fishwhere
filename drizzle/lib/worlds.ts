export const fishFreedMessage = "Congrats, you have freed the fish.";

export const worlds = [
  { id: 'cyberpunk-city', name: 'Cyberpunk City', description: 'Neon streets and electric-blue holograms.', color: '#164ec4' },
  { id: 'abyss', name: 'Abyss', description: 'Bioluminescent caves and drifting jellyfish.', color: '#087687' },
  { id: 'dreamcore', name: 'Dreamcore', description: 'Floating islands and impossible towers in a pastel sky.', color: '#854da3' },
  { id: 'zen-garden', name: 'Zen Garden', description: 'Cherry blossoms and wooden bridges over a quiet koi pond.', color: '#526339' },
  { id: 'dark-academia', name: 'Dark Academia', description: 'Candlelit shelves in a submerged library.', color: '#824b39' },
] as const;

export type World = (typeof worlds)[number];

export function findWorld(id: unknown) {
  return worlds.find(world => world.id === id);
}

export function worldImage(world: World) {
  return `/assets/worlds/${world.id}.webp`;
}
