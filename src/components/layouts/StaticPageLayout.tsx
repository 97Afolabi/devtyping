import PageLayout from "./PageLayout";

export default function StaticPageLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <PageLayout title={title}>
      <div className="space-y-4 leading-relaxed">{children}</div>
    </PageLayout>
  );
}
