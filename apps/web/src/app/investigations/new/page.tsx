import { InvestigationForm } from "@/components/InvestigationForm";
import { Card, PageHeader } from "@/components/ui";

export default function NewInvestigationPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        eyebrow="Incident Investigation"
        title="New investigation"
        description="Describe the production issue you're seeing. Evidence is collected from AWS, Kubernetes, and monitoring connectors and analyzed automatically."
      />
      <Card className="p-6">
        <InvestigationForm />
      </Card>
    </div>
  );
}
