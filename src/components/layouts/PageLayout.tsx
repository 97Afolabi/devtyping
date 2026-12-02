export default function PageLayout({
  title,
  hideTitle = false,
  actions,
  children,
}: {
  title: string;
  hideTitle?: boolean;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="max-w-2xl mx-auto px-4 py-10 text-gray-800">
      <div
        className={`flex items-center ${
          hideTitle
            ? actions
              ? "justify-end mb-4"
              : ""
            : "justify-between mb-6"
        }`}
      >
        <h1 className={hideTitle ? "sr-only" : "font-mono text-3xl font-bold"}>
          {title}
        </h1>
        {actions}
      </div>
      {children}
    </div>
  );
}

// Centers a block that is wider than the page column, up to the screen width.
export function WideSection({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full md:w-[48rem] md:max-w-[calc(100vw-2rem)] md:relative md:left-1/2 md:-translate-x-1/2">
      {children}
    </div>
  );
}
