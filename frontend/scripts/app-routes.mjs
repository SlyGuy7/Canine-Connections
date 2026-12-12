// The fixed (no parameter) routes declared in src/main.jsx, without the leading slash.
export function staticRoutes(source) {
  return [...source.matchAll(/path:\s*"\/([^"]*)"/g)].map(m => m[1]).filter(r => r && !/[:*]/.test(r))
}
