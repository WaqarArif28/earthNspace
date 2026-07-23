export function getRealEarthDefaults(current = {}) {
  return {
    ...current,
    mode: 'inertia',
    omegaMult: 1,
    playing: true,
  };
}
