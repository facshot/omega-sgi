export function CategoryNav({ categories }: { categories: { id: string; name: string }[] }) {
  return (
    <nav
      className="flex gap-2 overflow-x-auto border-b border-neutral-100 bg-white px-4 py-2"
      aria-label="Categorías del menú"
    >
      {categories.map((category) => (
        <a
          key={category.id}
          href={`#cat-${category.id}`}
          className="shrink-0 rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium whitespace-nowrap"
        >
          {category.name}
        </a>
      ))}
    </nav>
  );
}
