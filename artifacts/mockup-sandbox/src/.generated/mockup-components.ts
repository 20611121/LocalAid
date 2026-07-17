export type MockupModule = Record<string, unknown>;
export type MockupModuleLoader = () => Promise<MockupModule>;

const discoveredModules = import.meta.glob("./components/mockups/**/*.tsx", {
  eager: false,
}) as Record<string, MockupModuleLoader>;

export const modules: Record<string, MockupModuleLoader> = Object.fromEntries(
  Object.entries(discoveredModules).map(([componentPath, loader]) => [
    componentPath,
    loader,
  ]),
);

export function registerMockupComponent(
  componentPath: string,
  loader: MockupModuleLoader,
): void {
  modules[componentPath] = loader;
}

export function registerMockupComponents(
  entries: Record<string, MockupModuleLoader>,
): void {
  Object.entries(entries).forEach(([componentPath, loader]) => {
    modules[componentPath] = loader;
  });
}

export default modules;
