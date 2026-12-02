export interface AssetEntry {
  id: string
  /** Text shown after "loading" on the boot screen. */
  label: string
  url: string
}

// Placeholder files for now. Replace with the real MacBook model, textures, etc.
// The boot screen is driven entirely by this list: add an entry, get a boot line.
export const assetManifest: AssetEntry[] = [
  { id: 'macbook', label: 'macbook.glb', url: '/assets/macbook.glb' },
  { id: 'desk', label: 'desk texture', url: '/assets/desk-texture.bin' },
  { id: 'lighting', label: 'hdri lighting', url: '/assets/hdri-lighting.bin' },
  { id: 'wallpaper', label: 'wallpaper', url: '/assets/wallpaper.bin' },
  { id: 'sounds', label: 'sounds', url: '/assets/sounds.bin' },
  { id: 'projects', label: 'mounting /projects', url: '/assets/projects.bin' },
]